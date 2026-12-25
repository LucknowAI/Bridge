import type { AttendedEvent, EventRepository } from "../ports/event-repository";
import type { KeeperRepository } from "../ports/keeper-repository";

export interface EventChoices {
  /** Communities this person runs events for. */
  communities: Array<{ slug: string; name: string }>;
  /** On the Bridge team. */
  keeper: boolean;
  /** Events they attend that are open now, the soonest first. */
  open: AttendedEvent[];
  /** Events they attend that are not open yet, or finished. */
  others: AttendedEvent[];
}

export const eventPath = (slug: string) => `/e/${slug}`;
export const KEEPERS_PATH = "/keepers";
export const communityPath = (slug: string) => `/orgs/${slug}/events`;

export async function eventChoices(attendeeId: string, { events, keepers }: { events: EventRepository; keepers: Pick<KeeperRepository, "find"> }): Promise<EventChoices> {
  const [attending, communities, keeper] = await Promise.all([events.listForAttendee(attendeeId), events.organizationsOf(attendeeId), keepers.find(attendeeId)]);
  return { communities, keeper: keeper !== null, open: attending.filter((event) => event.status === "open"), others: attending.filter((event) => event.status !== "open") };
}

/**
 * Where someone goes after signing in without a particular event in mind:
 * straight in when there is only one place, otherwise to the page that asks.
 * Null when they are not on any event.
 */
export function startingPath({ communities, keeper, open, others }: EventChoices): string | null {
  const places = [...open.map((event) => eventPath(event.slug)), ...communities.map((community) => communityPath(community.slug)), ...(keeper ? [KEEPERS_PATH] : [])];
  if (places.length === 1) return places[0];
  if (places.length) return "/my-events";
  if (others.length === 1) return eventPath(others[0].slug);
  return others.length ? "/my-events" : null;
}
