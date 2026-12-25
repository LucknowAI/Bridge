import { queueState } from "../../domain/matching/match-status";
import type { MatchQueue } from "../ports/match-queue";

export async function getMatchStatus(input: { eventId: string; participantId: string }, queue: MatchQueue) {
  return queueState(await queue.latestJob(input.eventId, input.participantId));
}
