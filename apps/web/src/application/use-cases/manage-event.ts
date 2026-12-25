import type { EventRecord, EventRepository, RosterAttendeeInput } from "../ports/event-repository";
import type { AuditLog } from "../ports/audit-log";
import { slugify } from "../../domain/shared/value-objects";
import { Intent } from "../../domain/participant/intent";
import { DEFAULT_TIME_ZONE, fromLocalInput } from "../../domain/shared/event-schedule";
import { boundedItems, boundedText, checkAll, LIMITS, ValidationError } from "../../domain/shared/validation";
import { assertOrganizerCan, type OrganizerAction } from "../../domain/shared/organizer-permissions";

/** Throws unless the attendee's role on the event allows the action. */
export async function authorizeOrganizer(events: EventRepository, eventId: string, attendeeId: string, action: OrganizerAction): Promise<void> {
  assertOrganizerCan(await events.organizerRoles(eventId, attendeeId), action);
}

/** What an organiser types for an event. Dates are as the date input gives them, in the event's time zone. */
export interface EventForm {
  name: string;
  description: string;
  startsAt: string;
  endsAt: string;
  venue: string;
}

export async function createEvent(input: EventForm & { organizationSlug: string; organizerId: string; now?: Date }, events: EventRepository) {
  const organization = await events.findOrganization(input.organizationSlug);
  if (!organization) throw new Error("Organization not found");
  if (!(await events.hasOrganizationAccess(input.organizationSlug, input.organizerId))) throw new Error("You are not an organiser for this community");
  const details = eventDetails(input, DEFAULT_TIME_ZONE);
  if (details.endsAt < (input.now ?? new Date())) throw new ValidationError("endsAt", "This is in the past");
  const event = { ...details, organizationId: organization.id, organizerId: input.organizerId, timeZone: DEFAULT_TIME_ZONE };
  for (const slug of slugChoices(details.name, details.startsAt)) {
    try {
      return await events.create({ ...event, slug });
    } catch (error) {
      // Links are shared by every community, so a popular name may be taken already.
      if ((error as { code?: string }).code !== "23505") throw error;
    }
  }
  throw new ValidationError("name", "That name is taken. Add a word to it");
}

export async function updateEvent(
  input: EventForm & { eventId: string; organizerId: string; timeZone: string; intents: string[]; zones: string[] },
  events: EventRepository, audit?: AuditLog
) {
  await authorizeOrganizer(events, input.eventId, input.organizerId, "configure");
  const updated = await events.update(input.eventId, {
    ...eventDetails(input, input.timeZone),
    ...checkAll({
      intents: () => eventIntents(input.intents),
      zones: () => boundedItems(input.zones, "zones", "places", { count: LIMITS.zoneCount, length: LIMITS.zoneLength }),
    }),
  });
  if (!updated) throw new Error("Event not found");
  await audit?.record({ eventId: input.eventId, actorId: input.organizerId, action: "event.updated" });
  return updated;
}

/** Opens a draft, finishes an open event, or opens a finished one again. */
export async function setEventStatus(input: { event: EventRecord; organizerId: string; status: "open" | "closed" }, events: EventRepository, audit?: AuditLog) {
  const { event, status } = input;
  await authorizeOrganizer(events, event.id, input.organizerId, "configure");
  if (event.status === status) return;
  if (status === "closed" && event.status === "draft") throw new Error("Open the event before you finish it");
  if (status === "open" && !(event.starts_at && event.ends_at && event.venue)) throw new Error("Add the date and venue in Settings first");
  await events.setStatus(event.id, status);
  await audit?.record({ eventId: event.id, actorId: input.organizerId, action: status === "open" ? "event.opened" : "event.finished" });
}

export async function importEventRoster(input: { eventId: string; organizerId: string; records: RosterAttendeeInput[] }, events: EventRepository, audit?: AuditLog) {
  await authorizeOrganizer(events, input.eventId, input.organizerId, "importRoster");
  if (!input.records.length) return { created: 0, attached: 0, alreadyOnRoster: 0, keptExisting: 0, phoneConflicts: 0, optedOut: 0 };
  const result = await events.importRoster(input.eventId, input.records);
  await audit?.record({ eventId: input.eventId, actorId: input.organizerId, action: "roster.imported", details: { rows: input.records.length, ...result } });
  return result;
}

/** Checks the form and reports every mistake together. */
function eventDetails(form: EventForm, timeZone: string) {
  const required = (key: "name" | "description" | "venue", label: string, max: number, missing: string) => () => {
    if (!form[key].trim()) throw new ValidationError(key, missing);
    return boundedText(form[key], key, label, max, key === "name" ? { min: LIMITS.eventNameMin } : {})!;
  };
  const moment = (key: "startsAt" | "endsAt", missing: string) => () => {
    const date = fromLocalInput(form[key], timeZone);
    if (!date) throw new ValidationError(key, missing);
    return date;
  };
  const details = checkAll({
    name: required("name", "Event name", LIMITS.eventName, "Give the event a name"),
    description: required("description", "This", LIMITS.eventDescription, "Say what it is about"),
    startsAt: moment("startsAt", "Choose when it starts"),
    endsAt: moment("endsAt", "Choose when it ends"),
    venue: required("venue", "Venue", LIMITS.venue, "Say where it is, or write “Online”"),
  });
  if (details.endsAt <= details.startsAt) throw new ValidationError("endsAt", "It must end after it starts");
  return details;
}

/** The link's last part: the name, then the name with its month, then with a few letters. */
function slugChoices(name: string, startsAt: Date): string[] {
  const base = slugify(name).slice(0, LIMITS.eventSlug - 10) || "event";
  const month = startsAt.toISOString().slice(0, 7);
  return [base, `${base}-${month}`, ...Array.from({ length: 3 }, () => `${base}-${Math.random().toString(36).slice(2, 6)}`)];
}

function eventIntents(values: string[]) {
  const intents = boundedItems(values.map((value) => value.toUpperCase()), "intents", "intents",
    { count: Object.keys(Intent).length, length: 40 });
  if (!intents.length || intents.some((intent) => !Object.values(Intent).includes(intent as Intent))) {
    throw new ValidationError("intents", "Choose at least one thing people can come for");
  }
  return intents;
}
