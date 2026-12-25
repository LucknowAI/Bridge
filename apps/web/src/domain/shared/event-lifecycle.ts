/**
 * What each event status permits. Every participant action and
 * the background worker check this one table, so draft,
 * open, and closed events behave the same way everywhere.
 */
/** An open event finishes by itself this many days after it ends, so people can still connect afterwards. */
export const FINISH_AFTER_DAYS = 7;

export type EventStatus = "draft" | "open" | "closed";

export type EventAction =
  | "saveProfile"
  | "search"
  | "refreshMatches"
  | "requestIntro"
  | "shareZone"
  | "viewMatches"
  | "respondToIntro"
  | "processJob";

const ALLOWED: Record<EventAction, readonly EventStatus[]> = {
  saveProfile: ["open"],
  search: ["open"],
  refreshMatches: ["open"],
  requestIntro: ["open"],
  shareZone: ["open"],
  // After an event closes, people keep their results and can answer requests already sent.
  viewMatches: ["open", "closed"],
  respondToIntro: ["open", "closed"],
  processJob: ["open"],
};

const LABELS: Record<EventAction, string> = {
  saveProfile: "Profile editing",
  search: "Search",
  refreshMatches: "Refreshing matches",
  requestIntro: "Requesting introductions",
  shareZone: "Sharing your venue zone",
  viewMatches: "Matches",
  respondToIntro: "Replying to introductions",
  processJob: "Matching",
};

export function eventAllows(status: EventStatus, action: EventAction): boolean {
  return ALLOWED[action].includes(status);
}

export function assertEventAllows(status: EventStatus, action: EventAction): void {
  if (eventAllows(status, action)) return;
  const label = LABELS[action];
  throw new Error(status === "draft"
    ? `${label} becomes available when the event opens.`
    : `${label} ended when the event closed.`);
}
