import { REMIND_EVERY_HOURS, RESEND_AFTER_MINUTES } from "../../domain/participant/invitation";
import { boundedText, emailAddress, LIMITS, ValidationError } from "../../domain/shared/validation";
import type { AuditLog } from "../ports/audit-log";
import type { EventRecord, EventRepository } from "../ports/event-repository";
import type { RateLimiter } from "../ports/rate-limiter";
import { countInvitation } from "./limit-invitations";
import { authorizeOrganizer } from "./manage-event";

interface Dependencies { events: EventRepository; limiter: RateLimiter; audit?: AuditLog }

/**
 * Invites one person (again), or everyone never invited. The worker sends the
 * e-mails, so this returns at once however long the list is; a refused address
 * shows beside the person.
 */
export async function inviteAttendees(input: Invitation, dependencies: Dependencies): Promise<number> {
  const { event, organizerId, attendeeId } = input;
  const { events, limiter } = dependencies;
  await authorizeOrganizer(events, event.id, organizerId, "invite");
  if (event.status !== "open") throw new Error("Open the event first. An invitation is no use before people can sign in");
  if (attendeeId) {
    const person = await events.rosterPerson(event.id, { id: attendeeId });
    if (!person) throw new Error("This attendee is not on the event roster");
    await countInvitation(limiter, event.organization_id, person.email);
  }
  return queue(input, dependencies);
}

interface Invitation { event: EventRecord; organizerId: string; attendeeId?: string }

/** After the checks above, or their equal, have passed. */
async function queue({ event, organizerId, attendeeId }: Invitation, { events, audit }: Dependencies): Promise<number> {
  const queued = await events.queueInvitations(event.id, attendeeId ?? null, RESEND_AFTER_MINUTES);
  if (attendeeId && !queued) {
    throw new Error(`They cannot be invited right now: they have signed in, were removed, or were invited in the last ${RESEND_AFTER_MINUTES} minutes.`);
  }
  await audit?.record({ eventId: event.id, actorId: organizerId, action: "invitations.sent", subjectId: attendeeId ?? null, details: { queued, resend: Boolean(attendeeId) } });
  return queued;
}

/** Reminds everyone who knows about the event but has not finished a profile. */
export async function remindAttendees(input: { event: EventRecord; organizerId: string }, { events, audit }: Pick<Dependencies, "events" | "audit">): Promise<number> {
  await authorizeOrganizer(events, input.event.id, input.organizerId, "invite");
  if (input.event.status !== "open") throw new Error("Reminders go out while the event is open");
  const queued = await events.queueReminders(input.event.id, REMIND_EVERY_HOURS);
  if (queued) await audit?.record({ eventId: input.event.id, actorId: input.organizerId, action: "reminders.sent", details: { queued } });
  return queued;
}

/** Adds one person by hand, and invites them when the event is open. */
export async function addAttendee(input: { event: EventRecord; organizerId: string; name: string; email: string }, dependencies: Dependencies): Promise<{ invited: boolean }> {
  const { event, organizerId } = input;
  const { events, limiter, audit } = dependencies;
  await authorizeOrganizer(events, event.id, organizerId, "importRoster");
  const name = boundedText(input.name, "name", "Name", LIMITS.personName);
  if (!name) throw new ValidationError("name", "Write their name");
  const email = emailAddress(input.email);
  if (await events.rosterPerson(event.id, { email })) throw new ValidationError("email", "They are on the list already");
  if (event.status === "open") await countInvitation(limiter, event.organization_id, email);
  // Adding one person by hand is a choice about that person, so an earlier "leave" no longer counts.
  await events.clearOptOut(event.id, email);
  await events.importRoster(event.id, [{
    name, email, phone: null, about_me: null, designation: null, domain: null, self_description: null, years_of_experience: null, most_impressive_build: null,
  }]);
  await audit?.record({ eventId: event.id, actorId: organizerId, action: "attendee.added" });
  if (event.status !== "open") return { invited: false };
  const person = await events.rosterPerson(event.id, { email });
  await queue({ event, organizerId, attendeeId: person!.id }, dependencies);
  return { invited: true };
}

/** Moves someone's place on the list to the right address and invites them there. Returns their new id. */
export async function correctAddress(input: { event: EventRecord; organizerId: string; attendeeId: string; email: string }, dependencies: Dependencies): Promise<string> {
  const { event, organizerId, attendeeId } = input;
  const { events, limiter, audit } = dependencies;
  await authorizeOrganizer(events, event.id, organizerId, "importRoster");
  const email = emailAddress(input.email);
  const person = await events.rosterPerson(event.id, { id: attendeeId });
  if (!person) throw new Error("This attendee is not on the event roster");
  if (event.status === "open") await countInvitation(limiter, event.organization_id, email);
  let id = attendeeId;
  if (person.email !== email) {
    const corrected = await events.correctEmail(event.id, attendeeId, email);
    if (corrected === "signed in") throw new ValidationError("email", "They have signed in with this address, so it cannot be changed here");
    if (corrected === "on the list") throw new ValidationError("email", "Someone else on the list has this address");
    id = corrected.id;
    await audit?.record({ eventId: event.id, actorId: organizerId, action: "attendee.address_corrected", subjectId: id });
  }
  if (event.status === "open") await queue({ event, organizerId, attendeeId: id }, dependencies);
  return id;
}

/**
 * Removes or restores one attendee's access. Removal takes effect on their
 * next request (existing sessions included) and drops them from matching and
 * everyone's results; their history stays for the organiser.
 */
export async function setAttendeeAccess(input: { eventId: string; organizerId: string; attendeeId: string; revoked: boolean }, { events, audit }: Pick<Dependencies, "events" | "audit">): Promise<void> {
  await authorizeOrganizer(events, input.eventId, input.organizerId, "manageAccess");
  if (!(await events.setRevoked(input.eventId, input.attendeeId, input.revoked))) {
    throw new Error("This attendee is not on the event roster");
  }
  await audit?.record({
    eventId: input.eventId, actorId: input.organizerId, action: input.revoked ? "access.removed" : "access.restored", subjectId: input.attendeeId,
  });
}
