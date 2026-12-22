import type { ContactKind } from "../../domain/connection/connection.rules";
import type { IntroRequest, IntroStatus } from "../../domain/connection/intro-request.entity";

export interface IntroRepository {
  create(input: { eventId: string; requesterId: string; recipientId: string; message?: string | null }): Promise<IntroRequest>;
  findById(eventId: string, introId: string): Promise<IntroRequest | null>;
  respond(eventId: string, introId: string, actorId: string, status: Extract<IntroStatus, "accepted" | "declined">): Promise<IntroRequest>;
  /** Requests in either direction between two people. */
  findBetween(eventId: string, a: string, b: string): Promise<IntroRequest[]>;
  /** Requests from others that this person has not answered yet. */
  countWaiting(eventId: string, recipientId: string): Promise<number>;
  countPendingOutgoing(eventId: string, requesterId: string): Promise<number>;
  /** The participant's requests, excluding those with someone removed from the event. */
  listForParticipant(eventId: string, participantId: string): Promise<IntroRequest[]>;
  /** Accepted connections with the details their owners share; `mine` is what the participant shares with them. */
  getRevealedContacts(eventId: string, participantId: string): Promise<Array<{
    intro: IntroRequest;
    contact: { id: string; name: string; email: string | null; phone: string | null; venueZone: string | null };
    mine: Record<ContactKind, boolean>;
  }>>;
  /** Shares the person's own e-mail or phone with the other side of one connection. */
  shareContact(introId: string, attendeeId: string, kind: ContactKind): Promise<void>;
}
