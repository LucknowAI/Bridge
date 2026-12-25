import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { guessFields, saysNo } from "@/src/domain/participant/roster-columns";
import { readRosterFile } from "@/src/lib/roster-file";
import { ValidationError } from "@/src/domain/shared/validation";

function workbook(rows: Array<Record<string, unknown>>): ArrayBuffer {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(rows), "Roster");
  return XLSX.write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
}

function fileError(action: () => unknown): ValidationError {
  try {
    action();
  } catch (error) {
    expect(error).toBeInstanceOf(ValidationError);
    expect((error as ValidationError).field).toBe("file");
    return error as ValidationError;
  }
  throw new Error("expected a ValidationError");
}

describe("readRosterFile", () => {
  it("imports valid rows and counts the ones it skips", () => {
    const { records, problems, repeatedPhones } = readRosterFile(workbook([
      { Name: "Asha", Email: "Asha@Example.com", Phone: "9876543210" },
      { Name: "No mail", Email: "" },
      { Name: "Bad mail", Email: "not-an-email" },
      { Name: "Same mail", Email: "asha@example.com" },
      { Name: "Same phone", Email: "other@example.com", Phone: "+91 98765 43210" },
      { Name: "Ravi", Email: "ravi@example.com" },
    ]));
    expect(records.map((record) => record.email)).toEqual(["asha@example.com", "other@example.com", "ravi@example.com"]);
    expect(records[1].phone).toBeNull();
    expect(repeatedPhones).toBe(1);
    // Row 1 is the header, so people start at row 2, as the organiser sees them.
    expect(problems).toEqual([
      { row: 3, name: "No mail", problem: "There is no e-mail address." },
      { row: 4, name: "Bad mail", problem: "The e-mail address is not complete." },
      { row: 5, name: "Same mail", problem: "The same e-mail address as row 2." },
    ]);
  });

  it.each(["RSVP Status", "Attending", "Are you coming?", "approval_status"])("adds only the people who said yes in “%s”", (column) => {
    const { records, notComing } = readRosterFile(workbook([
      { Name: "Asha", Email: "asha@example.com", [column]: "Yes" },
      { Name: "Ravi", Email: "ravi@example.com", [column]: "No" },
      { Name: "Isha", Email: "isha@example.com", [column]: "approved" },
      { Name: "Omar", Email: "omar@example.com", [column]: "pending" },
    ]));
    expect(records.map((record) => record.name)).toEqual(["Asha", "Isha"]);
    expect(notComing).toBe(2);
  });

  it("keeps people whose answer is not a plain yes or no", () => {
    expect(readRosterFile(workbook([{ Email: "asha@example.com", Attending: "In person" }, { Email: "ravi@example.com", Attending: "" }])).records).toHaveLength(2);
  });

  it("adds everyone when no column says who is coming", () => {
    expect(readRosterFile(workbook([{ Name: "Asha", Email: "asha@example.com" }, { Email: "ravi@example.com" }])).records).toHaveLength(2);
  });

  it("reads LinkedIn and GitHub columns, and drops links that are not profiles", () => {
    const { records } = readRosterFile(workbook([
      { Email: "a@example.com", LinkedIn: "https://in.linkedin.com/in/asha-k/?trk=x", GitHub: "asha" },
      { Email: "b@example.com", LinkedIn: "https://evil.example/in/asha", GitHub: "n/a" },
    ]));
    expect(records[0]).toMatchObject({ linkedin_url: "https://www.linkedin.com/in/asha-k", github_url: "https://github.com/asha" });
    expect(records[1]).toMatchObject({ linkedin_url: null, github_url: null });
  });

  it("tells a portfolio from a GitHub profile when they share a column", () => {
    const { records } = readRosterFile(workbook([
      { Email: "a@example.com", "GitHub/Portfolio URL": "https://asha.dev" },
      { Email: "b@example.com", "GitHub/Portfolio URL": "github.com/ravi" },
      { Email: "c@example.com", "GitHub/Portfolio URL": "https://github.com/mina, mina.design" },
      { Email: "d@example.com", "GitHub/Portfolio URL": "N/A" },
    ]));
    expect(records.map((row) => [row.github_url, row.portfolio_url])).toEqual([
      [null, "https://asha.dev/"], ["https://github.com/ravi", null], ["https://github.com/mina", "https://mina.design/"], [null, null],
    ]);
  });

  it("reads a Commudle CSV export: title rows, confirmed people only, several links in a cell", () => {
    const csv = [
      "All entries for Demo Event", "", "Exported on Monday,,", "",
      "Name,Email,About Me,Registration Status,Social Profile Links,Phone Number,GitHub/Portfolio URL,Current Role & Organization,Years of Experience,What’s the most impressive thing you've built with AI? ",
      `Zoë,zoe@example.com,"${"long ".repeat(300)}",confirmed,"https://github.com/zoe-dev\nwww.linkedin.com/in/zoe-k",9876543210,none,"Engineer, Acme",10+ Years,A robot`,
      "Wei,wei@example.com,,waiting,,,,,,",
      "Can,can@example.com,,cancelled,,,,,,",
      ",,,confirmed,,,,,,",
    ].join("\n");
    const { records, problems, notComing } = readRosterFile(new TextEncoder().encode(csv).buffer as ArrayBuffer);
    expect({ problems: problems.length, notComing, count: records.length }).toEqual({ problems: 1, notComing: 2, count: 1 });
    expect(records[0]).toMatchObject({
      name: "Zoë", phone: "+919876543210", designation: "Engineer, Acme", years_of_experience: null, most_impressive_build: "A robot",
      linkedin_url: "https://www.linkedin.com/in/zoe-k", github_url: "https://github.com/zoe-dev",
    });
    expect(records[0].about_me!.length).toBeLessThanOrEqual(1000);
  });

  it("joins first and last names, unless there is a full name", () => {
    expect(readRosterFile(workbook([{ "First Name": "Asha", "Last Name": "Menon", "Email Address": "a@example.com" }])).records[0].name).toBe("Asha Menon");
    expect(readRosterFile(workbook([{ name: "Asha Menon", first_name: "Asha", last_name: "Menon", email: "a@example.com" }])).records[0].name).toBe("Asha Menon");
  });

  it("finds the e-mail column by its content when its name says nothing", () => {
    const file = readRosterFile(workbook([{ Guest: "Asha", "Where to write": "a@example.com" }]));
    expect(file.columns).toEqual([{ header: "Guest", field: null }, { header: "Where to write", field: "email" }]);
    expect(file.records).toHaveLength(1);
  });

  it("uses the columns the organiser chose instead of the guess", () => {
    const list = workbook([{ Guest: "Asha", Email: "a@example.com", "Bringing food?": "No" }]);
    expect(readRosterFile(list).records[0].name).toBeNull();
    expect(readRosterFile(list, ["name", "email", null]).records[0].name).toBe("Asha");
    expect(readRosterFile(list, ["name", "email", "coming"])).toMatchObject({ records: [], notComing: 1 });
    expect(fileError(() => readRosterFile(list, ["name", null, null])).message).toMatch(/Choose which column holds the e-mail/);
  });

  it("knows a tool's own status words, and only a clear no in people's answers", () => {
    expect(saysNo("Approval Status", "refunded")).toBe(true);
    expect(saysNo("Approval Status", "approved")).toBe(false);
    expect(saysNo("Attending?", "Online, from home")).toBe(false);
    expect(saysNo("Attending?", "no, sorry")).toBe(true);
    expect(guessFields(["Name", "Role", "Title", "T-shirt size"])).toEqual(["name", "designation", null, null]);
  });

  it("says so when there is no e-mail column", () => {
    expect(fileError(() => readRosterFile(workbook([{ Name: "Asha" }]))).message).toMatch(/e-mail column/);
  });

  it("rejects a file that is not a workbook", () => {
    expect(fileError(() => readRosterFile(new TextEncoder().encode("\u0000\u0001 not excel").buffer as ArrayBuffer)).message).toMatch(/could not be read|e-mail column/i);
  });
});
