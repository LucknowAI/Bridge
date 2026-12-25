import type { ProfileLinks } from "../../domain/participant/profile-links";
import type { ParticipantProfile, ParticipantProfileInput } from "../../domain/participant/participant.entity";

export interface CandidateQuery {
  eventId: string;
  embedding?: number[] | null;
  /** The model behind `embedding`; vectors from other models are not ranked against it. */
  embeddingModel?: string | null;
  /** Without an embedding, only candidates matching one of these words, best first. Names match either way. */
  terms?: string[];
  /** Only people with one of these intents (the viewer's welcomed intents); null for all. */
  welcomedIntents?: string[] | null;
  limit?: number;
}

export interface ParticipantRepository {
  /** `withVector` only where the vector is used: it is far larger than the rest together. */
  findProfile(eventId: string, attendeeId: string, options?: { withVector?: boolean }): Promise<ParticipantProfile | null>;
  /** The people behind a list of ids, as others see them: for lists of requests and connections. */
  findPeople(eventId: string, ids: string[]): Promise<Array<{ id: string; name: string; designation: string | null; domain: string | null; links: ProfileLinks }>>;
  /** Links from the organizer's roster, used only to pre-fill the person's own form. */
  rosterLinks(attendeeId: string): Promise<ProfileLinks>;
  /** Saves the profile and durably queues the work that reflects it. */
  saveProfile(input: ParticipantProfileInput): Promise<ParticipantProfile>;
  /** People for someone's own list, closest first, with how close each is to them. */
  listCandidates(input: CandidateQuery & { viewerId: string }): Promise<ParticipantProfile[]>;
  /** The same for a search, as ids only: the list is shared by everyone who searches for this. */
  searchIds(input: CandidateQuery): Promise<string[]>;
  /** Changes whenever the event's participants change; part of retrieval cache keys. */
  corpusRevision(eventId: string): Promise<number>;
  /** Those of `ids` the viewer may see now, in that order, with how close each is to them and to the search. */
  findCandidatesByIds(eventId: string, ids: string[], viewer: { viewerId: string; query?: number[] | null; model?: string | null }): Promise<ParticipantProfile[]>;
  setEmbedding(eventId: string, attendeeId: string, embedding: number[], model: string): Promise<void>;
  /** Writes the embedding only while the profile is still at `revision`; false when it moved on. */
  setEmbeddingAt(eventId: string, attendeeId: string, embedding: number[], revision: number, model: string): Promise<boolean>;
  hasEventAccess(eventId: string, attendeeId: string): Promise<boolean>;
}
