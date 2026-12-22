import type { IntroRepository } from "../ports/intro-repository";
import type { AuditLog } from "../ports/audit-log";
import { mayRevealContact } from "../../domain/connection/connection.rules";
import type { ContactKind } from "../../domain/connection/connection.rules";

/** Shares the actor's own e-mail or phone with one accepted connection. */
export async function shareContact(
  input: { eventId: string; introId: string; actorId: string; kind: ContactKind },
  dependencies: { intros: IntroRepository; audit?: AuditLog }
): Promise<void> {
  const intro = await dependencies.intros.findById(input.eventId, input.introId);
  if (!intro || (intro.requesterId !== input.actorId && intro.recipientId !== input.actorId)) throw new Error("Connection not found");
  if (!mayRevealContact(intro)) throw new Error("You can share contact details once you are connected");
  await dependencies.intros.shareContact(intro.id, input.actorId, input.kind);
  await dependencies.audit?.record({
    eventId: input.eventId, actorId: input.actorId, action: "contacts.shared",
    subjectId: intro.requesterId === input.actorId ? intro.recipientId : intro.requesterId,
  });
}
