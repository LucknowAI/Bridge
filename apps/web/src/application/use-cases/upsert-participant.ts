import { validateProfile, type ParticipantProfileInput } from "../../domain/participant/participant.entity";
import type { ParticipantRepository } from "../ports/participant-repository";

/** Saves the profile; the repository queues its matching in the same transaction. */
export async function upsertParticipant(input: ParticipantProfileInput, dependencies: { participants: ParticipantRepository }) {
  return dependencies.participants.saveProfile(validateProfile(input));
}
