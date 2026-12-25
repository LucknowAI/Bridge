import * as XLSX from "xlsx";
import { attendees } from "@match-maker/db";
import type { RosterAttendeeInput } from "../application/ports/event-repository";
import { clip, LIMITS, ValidationError } from "../domain/shared/validation";
import { parseProfileLink, type ProfileLinkKey } from "../domain/participant/profile-links";

const COLUMN_NAMES = {
  name: ["name", "full name"],
  email: ["email", "email address", "mail"],
  phone: ["phone number", "phone", "mobile", "contact"],
  about_me: ["about me", "about", "bio", "about_me"],
  designation: ["designation", "title", "job title", "role", "current role & organization", "current role"],
  domain: ["domain", "primary domain", "field"],
  self_description: ["which describes you best right now", "which best describes you right now", "self description", "describes you", "i am", "self_description"],
  years_of_experience: ["years of experience", "years_of_experience", "experience", "yoe"],
  most_impressive_build: ["what most impressive thing you have built with ai", "what's the most impressive thing you've built with ai", "most impressive build", "impressive build", "built with ai", "most_impressive_build"],
  linkedin_url: ["linkedin", "linkedin url", "linkedin profile", "linkedin link", "linkedin_url", "social profile links", "social links"],
  github_url: ["github", "github url", "github profile", "github username", "github_url", "github/portfolio url", "social profile links", "social links"],
  portfolio_url: ["portfolio", "portfolio url", "portfolio link", "website", "personal website", "portfolio_url", "github/portfolio url", "social profile links", "social links"],
  registration_status: ["registration status", "rsvp status", "approval status", "approval_status"],
  coming: ["rsvp", "attending", "are you attending", "coming", "are you coming", "will you attend"],
} as const;

export interface RosterParseResult {
  records: RosterAttendeeInput[];
  /** Rows left out: missing or invalid e-mail, or an e-mail already seen in the file. */
  skipped: number;
  /** Rows whose registration status says they are not coming: waiting, cancelled, rejected. */
  notConfirmed: number;
  /** People kept without their phone, because an earlier row has the same number. */
  repeatedPhones: number;
}

/** Some exports put a title and notes above the column names. */
const HEADER_SEARCH_ROWS = 20;
const CONFIRMED = new Set(["confirmed", "approved", "accepted", "registered", "going", "attending", "coming", "yes", "y", "true"]);
/** In a “coming?” column people also write things like “in person”, so only a clear no counts as one. */
const NOT_COMING = /^(?:no|n|not|false|maybe|declined|cancell?ed|rejected|waiting|waitlist(?:ed)?|pending)\b/i;
const SOCIAL_SITE = /(?:^|\/\/|\.)(?:linkedin|github|twitter|x|instagram|facebook)\.com\b/i;
/** What people type when they have no link. */
const NO_LINK = new Set(["na", "none", "nil", "null", "no", "yes", "not", "nope", "soon"]);

export function parseRosterWorkbook(bytes: ArrayBuffer): RosterParseResult {
  const sheet = readFirstSheet(bytes);
  const table = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: "", blankrows: false });
  const headerIndex = table.slice(0, HEADER_SEARCH_ROWS)
    .findIndex((cells) => cells.some((cell) => (COLUMN_NAMES.email as readonly string[]).includes(normalizeHeader(String(cell)))));
  if (headerIndex < 0) throw new ValidationError("file", "No e-mail column was found. Add a column named “Email” and try again.");
  const headers = table[headerIndex].map((cell) => normalizeHeader(String(cell)));
  const rawRows = table.slice(headerIndex + 1);
  if (rawRows.length > LIMITS.rosterRows) {
    throw new ValidationError("file", `Roster files are limited to ${LIMITS.rosterRows.toLocaleString("en")} rows`);
  }

  const seenEmails = new Set<string>();
  const seenPhones = new Set<string>();
  const result: RosterAttendeeInput[] = [];
  let notConfirmed = 0;
  let repeatedPhones = 0;
  for (const cells of rawRows) {
    const row: Record<string, unknown> = {};
    // The first column wins when a name repeats.
    headers.forEach((header, index) => { if (header && !(header in row)) row[header] = cells[index]; });
    const status = pick(row, COLUMN_NAMES.registration_status)?.toLowerCase();
    if ((status && !CONFIRMED.has(status)) || NOT_COMING.test(pick(row, COLUMN_NAMES.coming) ?? "")) {
      notConfirmed += 1;
      continue;
    }
    const email = pick(row, COLUMN_NAMES.email)?.toLowerCase();
    const rawPhone = pick(row, COLUMN_NAMES.phone);
    let phone = rawPhone ? attendees.normalizePhone(rawPhone) : null;
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || seenEmails.has(email)) continue;
    if (phone && seenPhones.has(phone)) {
      phone = null;
      repeatedPhones += 1;
    }
    const rawYears = pick(row, COLUMN_NAMES.years_of_experience);
    const years = rawYears ? Number.parseInt(rawYears, 10) : NaN;
    result.push({
      name: pick(row, COLUMN_NAMES.name),
      email,
      phone,
      about_me: fit(pick(row, COLUMN_NAMES.about_me), LIMITS.aboutMe),
      designation: fit(pick(row, COLUMN_NAMES.designation), LIMITS.designation),
      domain: fit(pick(row, COLUMN_NAMES.domain), LIMITS.domain),
      self_description: fit(pick(row, COLUMN_NAMES.self_description), LIMITS.selfDescription),
      years_of_experience: Number.isInteger(years) && years >= 0 && years <= 80 ? years : null,
      most_impressive_build: fit(pick(row, COLUMN_NAMES.most_impressive_build), LIMITS.mostImpressiveBuild),
      // A link that is not a real profile is left out; the row still imports.
      linkedin_url: findLink("linkedinUrl", row, COLUMN_NAMES.linkedin_url),
      github_url: findLink("githubUrl", row, COLUMN_NAMES.github_url),
      portfolio_url: findLink("portfolioUrl", row, COLUMN_NAMES.portfolio_url),
    });
    seenEmails.add(email);
    if (phone) seenPhones.add(phone);
  }
  if (!result.length && notConfirmed) throw new ValidationError("file", "Nobody in this file is coming. Check the column that says so, such as “Registration status” or “Attending”.");
  if (!result.length) throw new ValidationError("file", "No rows with a valid e-mail address were found. Check the e-mail column.");
  return { records: result, skipped: rawRows.length - result.length - notConfirmed, notConfirmed, repeatedPhones };
}

function readFirstSheet(bytes: ArrayBuffer): XLSX.WorkSheet {
  const buffer = Buffer.from(bytes);
  // Excel files start with a ZIP or OLE signature; anything else is read as CSV text.
  const isExcel = buffer.subarray(0, 2).toString("latin1") === "PK" || buffer.readUInt16BE(0) === 0xd0cf;
  let workbook: XLSX.WorkBook;
  try {
    // `raw` keeps CSV cells as typed, so phone numbers and "10+" are not reinterpreted.
    workbook = isExcel ? XLSX.read(buffer, { type: "buffer" }) : XLSX.read(decodeText(buffer), { type: "string", raw: true });
  } catch {
    throw new ValidationError("file", "This file could not be read. Upload an .xlsx, .xls or .csv file.");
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

/** The first real profile link in any of the columns; a cell may hold several links. */
function findLink(key: ProfileLinkKey, row: Record<string, unknown>, columns: readonly string[]): string | null {
  for (const column of columns) {
    const parts = String(row[column] ?? "").split(/[\s,;|]+/).filter(Boolean);
    for (const part of parts) {
      // A bare word is a handle only when it stands alone in the cell and is not "none".
      const isUrl = /[/.]/.test(part);
      // In a column with all kinds of links, a portfolio is one that is not a profile elsewhere.
      if (key === "portfolioUrl" && (!isUrl || SOCIAL_SITE.test(part))) continue;
      if (!isUrl && (parts.length > 1 || column.startsWith("social") || NO_LINK.has(part.toLowerCase()))) continue;
      const link = parseProfileLink(key, part);
      if (link) return link;
    }
  }
  return null;
}

/** Cut to what the profile form accepts, so the person can save it. */
const fit = (value: string | null, max: number) => value && clip(value, max);

function normalizeHeader(value: string): string {
  return value.toLowerCase().replace(/[‘’]/g, "'").trim().replace(/\s+/g, " ").replace(/\s*[?:*.]+$/, "");
}

function pick(row: Record<string, unknown>, keys: readonly string[]): string | null {
  for (const key of keys) {
    const value = row[normalizeHeader(key)];
    if (value === undefined || value === null || value === "") continue;
    const text = String(value).trim();
    if (text) return text;
  }
  return null;
}
