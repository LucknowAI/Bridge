import type { AuditLog } from "../ports/audit-log";
import type { EventRepository } from "../ports/event-repository";
import type { ParticipantRepository } from "../ports/participant-repository";
import type { AccountDirectory, SafetyRepository } from "../ports/safety-repository";
import { boundedText, LIMITS, ValidationError } from "../../domain/shared/validation";
import { authorizeOrganizer } from "./manage-event";

/** Hides someone, and tells the organiser what happened when the person asks for that. */
export async function hidePerson(
  input: { eventId: string; personId: string; hiddenId: string; tellOrganiser: boolean; message: string },
  dependencies: { safety: SafetyRepository; participants: ParticipantRepository }
): Promise<void> {
  if (input.personId === input.hiddenId) throw new Error("You cannot hide yourself");
  if (!(await dependencies.participants.hasEventAccess(input.eventId, input.hiddenId))) throw new Error("This person is no longer part of the event");
  if (input.tellOrganiser && !input.message.trim()) throw new ValidationError("message", "Say what happened, so the organiser can help");
  const message = boundedText(input.message, "message", "This", LIMITS.reportMessage);
  await dependencies.safety.hide({ eventId: input.eventId, personId: input.personId, hiddenId: input.hiddenId, report: input.tellOrganiser ? message : null });
}

export async function handleReport(
  input: { eventId: string; organizerId: string; reportId: string },
  dependencies: { events: EventRepository; safety: SafetyRepository; audit?: AuditLog }
): Promise<void> {
  await authorizeOrganizer(dependencies.events, input.eventId, input.organizerId, "manageAccess");
  if (await dependencies.safety.markHandled(input.eventId, input.reportId)) {
    await dependencies.audit?.record({ eventId: input.eventId, actorId: input.organizerId, action: "report.handled" });
  }
}

/**
 * Deletes someone's profile, requests and connections at one event. When
 * nothing else of theirs is left on Bridge, the whole account goes too.
 */
export async function leaveEvent(
  input: { eventId: string; attendeeId: string },
  dependencies: { safety: SafetyRepository; accounts: AccountDirectory; audit?: AuditLog }
): Promise<{ accountErased: boolean }> {
  const left = await dependencies.safety.leaveEvent(input.eventId, input.attendeeId);
  if (!left) throw new Error("You are not on this event");
  await dependencies.audit?.record({ eventId: input.eventId, action: "attendee.left" });
  if (left.elsewhere) return { accountErased: false };
  await dependencies.accounts.erase(left.email);
  return { accountErased: true };
}
