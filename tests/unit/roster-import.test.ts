import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { parseRosterWorkbook } from "@/src/lib/excel-importer";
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

describe("parseRosterWorkbook", () => {
  it("imports valid rows and counts the ones it skips", () => {
    const { records, skipped, repeatedPhones } = parseRosterWorkbook(workbook([
      { Name: "Asha", Email: "Asha@Example.com", Phone: "9876543210" },
      { Name: "No mail", Email: "" },
      { Name: "Bad mail", Email: "not-an-email" },
      { Name: "Same mail", Email: "asha@example.com" },
      { Name: "Same phone", Email: "other@example.com", Phone: "+91 98765 43210" },
      { Name: "Ravi", Email: "ravi@example.com" },
    ]));
    expect(records.map((record) => record.email)).toEqual(["asha@example.com", "other@example.com", "ravi@example.com"]);
    expect(records[1].phone).toBeNull();
    expect({ skipped, repeatedPhones }).toEqual({ skipped: 3, repeatedPhones: 1 });
  });

  it.each(["RSVP Status", "Attending", "Are you coming?", "approval_status"])("adds only the people who said yes in “%s”", (column) => {
    const { records, notConfirmed } = parseRosterWorkbook(workbook([
      { Name: "Asha", Email: "asha@example.com", [column]: "Yes" },
      { Name: "Ravi", Email: "ravi@example.com", [column]: "No" },
      { Name: "Isha", Email: "isha@example.com", [column]: "approved" },
      { Name: "Omar", Email: "omar@example.com", [column]: "pending" },
    ]));
    expect(records.map((record) => record.name)).toEqual(["Asha", "Isha"]);
    expect(notConfirmed).toBe(2);
  });

  it("keeps people whose answer is not a plain yes or no", () => {
    expect(parseRosterWorkbook(workbook([{ Email: "asha@example.com", Attending: "In person" }, { Email: "ravi@example.com", Attending: "" }])).records).toHaveLength(2);
  });

  it("adds everyone when no column says who is coming", () => {
    expect(parseRosterWorkbook(workbook([{ Name: "Asha", Email: "asha@example.com" }, { Email: "ravi@example.com" }])).records).toHaveLength(2);
  });

  it("reads LinkedIn and GitHub columns, and drops links that are not profiles", () => {
    const { records } = parseRosterWorkbook(workbook([
      { Email: "a@example.com", LinkedIn: "https://in.linkedin.com/in/asha-k/?trk=x", GitHub: "asha" },
      { Email: "b@example.com", LinkedIn: "https://evil.example/in/asha", GitHub: "n/a" },
    ]));
    expect(records[0]).toMatchObject({ linkedin_url: "https://www.linkedin.com/in/asha-k", github_url: "https://github.com/asha" });
    expect(records[1]).toMatchObject({ linkedin_url: null, github_url: null });
  });

  it("tells a portfolio from a GitHub profile when they share a column", () => {
    const { records } = parseRosterWorkbook(workbook([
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
    const { records, skipped, notConfirmed } = parseRosterWorkbook(new TextEncoder().encode(csv).buffer as ArrayBuffer);
    expect({ skipped, notConfirmed, count: records.length }).toEqual({ skipped: 1, notConfirmed: 2, count: 1 });
    expect(records[0]).toMatchObject({
      name: "Zoë", phone: "+919876543210", designation: "Engineer, Acme", years_of_experience: 10, most_impressive_build: "A robot",
      linkedin_url: "https://www.linkedin.com/in/zoe-k", github_url: "https://github.com/zoe-dev",
    });
    expect(records[0].about_me!.length).toBeLessThanOrEqual(1000);
  });

  it("says so when nobody is confirmed, or there is no e-mail column", () => {
    expect(fileError(() => parseRosterWorkbook(workbook([{ Email: "a@example.com", "Registration Status": "waiting" }]))).message).toMatch(/Nobody in this file is coming/);
    expect(fileError(() => parseRosterWorkbook(workbook([{ Name: "Asha" }]))).message).toMatch(/No e-mail column/);
  });

  it("rejects a file that is not a workbook", () => {
    expect(fileError(() => parseRosterWorkbook(new TextEncoder().encode("\u0000\u0001 not excel").buffer as ArrayBuffer)).message)
      .toMatch(/could not be read|no e-mail column/i);
  });

  it("rejects a roster without any usable e-mail", () => {
    expect(fileError(() => parseRosterWorkbook(workbook([{ Name: "Nobody", Email: "nope" }]))).message).toMatch(/No rows/);
  });
});
