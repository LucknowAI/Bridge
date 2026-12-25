import * as XLSX from "xlsx";
import { attendees } from "@match-maker/db";
import type { RosterAttendeeInput } from "../application/ports/event-repository";
import { parseProfileLink, type ProfileLinkKey } from "../domain/participant/profile-links";
import { guessFields, normalizeHeader, saysNo, type RosterField } from "../domain/participant/roster-columns";
import { clip, LIMITS, ValidationError } from "../domain/shared/validation";

export interface RosterProblem {
  /** As the row is numbered in the file. */
  row: number;
  name: string | null;
  problem: string;
}

export interface RosterFile {
  columns: Array<{ header: string; field: RosterField | null }>;
  /** People to add, once each. */
  records: RosterAttendeeInput[];
  /** Rows left out because something is wrong with them. */
  problems: RosterProblem[];
  /** People left out because the file says they are not coming. */
  notComing: number;
  /** People kept without their phone, because an earlier row has the same number. */
  repeatedPhones: number;
}

/** Some exports put a title and notes above the column names. */
const HEADER_SEARCH_ROWS = 20;
const ADDRESS = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Reads an Excel or CSV list. `chosen` overrides the guess for each column, in order. */
export function readRosterFile(bytes: ArrayBuffer, chosen?: Array<RosterField | null>): RosterFile {
  const { headers, rows } = readTable(bytes);
  const guessed = guessFields(headers);
  if (!guessed.includes("email")) {
    // No column is called e-mail, but one may still hold the addresses.
    const index = headers.findIndex((_, column) => rows.some(({ cells }) => ADDRESS.test(cells[column] ?? "")));
    if (index >= 0) guessed[index] = "email";
  }
  const fields = chosen?.length === headers.length ? chosen : guessed;
  if (!fields.includes("email")) throw new ValidationError("file", "Choose which column holds the e-mail address. Everyone needs one to sign in.");
  if (rows.length > LIMITS.rosterRows) throw new ValidationError("file", `A list can have up to ${LIMITS.rosterRows.toLocaleString("en")} rows`);

  const columnsOf = (field: RosterField) => fields.flatMap((value, index) => value === field ? [index] : []);
  const file: RosterFile = { columns: headers.map((header, index) => ({ header, field: fields[index] ?? null })), records: [], problems: [], notComing: 0, repeatedPhones: 0 };
  const rowOfEmail = new Map<string, number>();
  const phones = new Set<string>();

  for (const { number, cells } of rows) {
    const first = (field: RosterField) => columnsOf(field).map((index) => cells[index]).find(Boolean) ?? null;
    if (columnsOf("coming").some((index) => saysNo(headers[index]!, cells[index] ?? ""))) {
      file.notComing += 1;
      continue;
    }
    const name = columnsOf("name").map((index) => cells[index]).filter(Boolean).join(" ") || null;
    const email = first("email")?.toLowerCase() ?? "";
    const problem = !email ? "There is no e-mail address."
      : !ADDRESS.test(email) ? "The e-mail address is not complete."
      : rowOfEmail.has(email) ? `The same e-mail address as row ${rowOfEmail.get(email)}.`
      : null;
    if (problem) {
      file.problems.push({ row: number, name, problem });
      continue;
    }
    rowOfEmail.set(email, number);

    const written = first("phone");
    let phone = written ? attendees.normalizePhone(written) : null;
    if (phone && phones.has(phone)) {
      phone = null;
      file.repeatedPhones += 1;
    }
    if (phone) phones.add(phone);
    const linkCells = columnsOf("links").map((index) => ({ header: normalizeHeader(headers[index]!), text: cells[index] ?? "" }));
    file.records.push({
      name,
      email,
      phone,
      about_me: fit(first("about_me"), LIMITS.aboutMe),
      designation: fit(first("designation"), LIMITS.designation),
      domain: fit(first("domain"), LIMITS.domain),
      self_description: null,
      years_of_experience: null,
      most_impressive_build: fit(first("most_impressive_build"), LIMITS.mostImpressiveBuild),
      // A link that is not a real one is left out; the row still counts.
      linkedin_url: findLink("linkedinUrl", linkCells),
      github_url: findLink("githubUrl", linkCells),
      portfolio_url: findLink("portfolioUrl", linkCells),
    });
  }
  return file;
}

/** The first sheet as text, from its header row down. */
function readTable(bytes: ArrayBuffer): { headers: string[]; rows: Array<{ number: number; cells: string[] }> } {
  const sheet = readFirstSheet(bytes);
  const firstRow = sheet["!ref"] ? XLSX.utils.decode_range(sheet["!ref"]).s.r : 0;
  const lines = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: "", blankrows: true })
    .map((cells, index) => ({ number: firstRow + index + 1, cells: cells.map((cell) => String(cell ?? "").trim()) }))
    .filter(({ cells }) => cells.some(Boolean));
  let header = lines.slice(0, HEADER_SEARCH_ROWS).findIndex(({ cells }) => guessFields(cells).includes("email"));
  if (header < 0) header = lines.findIndex(({ cells }) => cells.some((cell) => ADDRESS.test(cell))) - 1;
  if (header < 0) throw new ValidationError("file", "No column names with an e-mail column were found. Put names above the columns, such as “Name” and “Email”.");
  return { headers: lines[header]!.cells, rows: lines.slice(header + 1) };
}

function readFirstSheet(bytes: ArrayBuffer): XLSX.WorkSheet {
  const buffer = Buffer.from(bytes);
  // Excel files start with a ZIP or OLE signature; anything else is read as CSV text.
  const isExcel = buffer.subarray(0, 2).toString("latin1") === "PK" || (buffer.length > 1 && buffer.readUInt16BE(0) === 0xd0cf);
  let workbook: XLSX.WorkBook;
  try {
    // `raw` keeps CSV cells as typed, so phone numbers and "10+" are not reinterpreted.
    workbook = isExcel ? XLSX.read(buffer, { type: "buffer" }) : XLSX.read(decodeText(buffer), { type: "string", raw: true });
  } catch {
    throw new ValidationError("file", "This file could not be read. Choose an .xlsx, .xls or .csv file.");
  }
  const sheet = workbook.Sheets[workbook.SheetNames[0] ?? ""];
  if (!sheet) throw new ValidationError("file", "The file has no sheets");
  return sheet;
}

/** UTF-8, or Windows text as older Excel versions save it. */
function decodeText(buffer: Buffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder("windows-1252").decode(buffer);
  }
}

const SOCIAL_SITE = /(?:^|\/\/|\.)(?:linkedin|github|twitter|x|instagram|facebook)\.com\b/i;
/** What people type when they have no link. */
const NO_LINK = new Set(["na", "none", "nil", "null", "no", "yes", "not", "nope", "soon"]);

/** The first real link of this kind in any of the cells; a cell may hold several. */
function findLink(key: ProfileLinkKey, cells: Array<{ header: string; text: string }>): string | null {
  const site = key === "linkedinUrl" ? "linkedin" : key === "githubUrl" ? "github" : null;
  for (const { header, text } of cells) {
    const parts = text.split(/[\s,;|]+/).filter(Boolean);
    for (const part of parts) {
      const isUrl = /[/.]/.test(part);
      // A portfolio is a link that is not a profile elsewhere.
      if (!site && (!isUrl || SOCIAL_SITE.test(part))) continue;
      // A bare word is a user name only alone in a column named after the site.
      if (site && !isUrl && (parts.length > 1 || !header.includes(site) || NO_LINK.has(part.toLowerCase()))) continue;
      const link = parseProfileLink(key, part);
      if (link) return link;
    }
  }
  return null;
}

/** Cut to what the profile form accepts, so the person can save it. */
const fit = (value: string | null, max: number) => value && clip(value, max);
