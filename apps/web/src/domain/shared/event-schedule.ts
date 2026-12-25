/**
 * Event times. They are typed and shown in the event's own time zone, so an
 * attendee abroad sees the hour on the poster, and stored as exact moments.
 */

/** Used for new events until organisers can choose one. */
export const DEFAULT_TIME_ZONE = "Asia/Kolkata";

export interface EventTimes {
  starts_at: Date | null;
  ends_at: Date | null;
  time_zone: string;
}

const parts = (date: Date, timeZone: string, options: Intl.DateTimeFormatOptions) =>
  Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone, ...options }).formatToParts(date).map((part) => [part.type, part.value]));

/** What a date-and-time input shows for this moment: "2027-01-09T17:00". */
export function toLocalInput(date: Date | null, timeZone: string): string {
  if (!date) return "";
  const at = parts(date, timeZone, { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return `${at.year}-${at.month}-${at.day}T${at.hour}:${at.minute}`;
}

/** The moment a date-and-time input means in that zone; null when it is not a real date. */
export function fromLocalInput(value: string, timeZone: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const wall = Date.parse(`${value}:00Z`);
  if (Number.isNaN(wall)) return null;
  // The zone's distance from UTC depends on the moment, so correct a first guess twice.
  let moment = wall;
  for (let i = 0; i < 2; i++) moment -= Date.parse(`${toLocalInput(new Date(moment), timeZone)}:00Z`) - wall;
  const date = new Date(moment);
  return toLocalInput(date, timeZone) === value ? date : null;
}

/** "Sat 9 Jan 2027, 5:00 pm" */
export function formatWhen(date: Date, timeZone: string): string {
  const at = parts(date, timeZone, { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
  return `${at.weekday} ${at.day} ${at.month} ${at.year}, ${at.hour}:${at.minute} ${at.dayPeriod}`;
}

/** "9 Jan" */
export function formatDay(date: Date, timeZone: string): string {
  const at = parts(date, timeZone, { day: "numeric", month: "short" });
  return `${at.day} ${at.month}`;
}

/** When and where in one line, leaving out what is not known. */
export function whenAndWhere(event: EventTimes & { venue: string | null }): string {
  return [event.starts_at && formatWhen(event.starts_at, event.time_zone), event.venue].filter(Boolean).join(" · ");
}
