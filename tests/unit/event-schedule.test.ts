import { describe, expect, it } from "vitest";
import { formatDay, formatWhen, fromLocalInput, toLocalInput, whenAndWhere } from "@/src/domain/shared/event-schedule";

const IST = "Asia/Kolkata";

describe("event times", () => {
  it("reads and shows a time in the event's own zone, whatever zone the server is in", () => {
    const start = fromLocalInput("2027-01-09T17:00", IST)!;
    expect(start.toISOString()).toBe("2027-01-09T11:30:00.000Z");
    expect(toLocalInput(start, IST)).toBe("2027-01-09T17:00");
    expect(formatWhen(start, IST)).toBe("Sat 9 Jan 2027, 5:00 pm");
    expect(formatDay(start, IST)).toBe("9 Jan");
  });

  it("handles midnight, and zones that change their clocks", () => {
    expect(toLocalInput(fromLocalInput("2027-01-09T00:00", IST), IST)).toBe("2027-01-09T00:00");
    expect(fromLocalInput("2027-07-01T09:00", "Europe/London")!.toISOString()).toBe("2027-07-01T08:00:00.000Z");
    expect(fromLocalInput("2027-01-01T09:00", "Europe/London")!.toISOString()).toBe("2027-01-01T09:00:00.000Z");
  });

  it.each(["", "tomorrow", "2027-02-30T10:00", "2027-13-01T10:00", "2027-01-09"])("refuses %s", (value) => expect(fromLocalInput(value, IST)).toBeNull());

  it("leaves out what is not known", () => {
    expect(whenAndWhere({ starts_at: null, ends_at: null, venue: "Online", time_zone: IST })).toBe("Online");
    expect(whenAndWhere({ starts_at: null, ends_at: null, venue: null, time_zone: IST })).toBe("");
  });
});
