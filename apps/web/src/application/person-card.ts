import type { IntroRequest, IntroStatus } from "../domain/connection/intro-request.entity";
import { commonGround, iceBreaker } from "../domain/matching/ice-breakers";
import type { MatchCandidate } from "../domain/matching/match-strategy";
import type { ParticipantProfile } from "../domain/participant/participant.entity";

/** What one attendee sees about another before they are connected. Never e-mail or phone. */
export interface PersonCardData {
  id: string;
  name: string;
  designation: string | null;
  domain: string | null;
  aboutMe: string | null;
  mostImpressiveBuild: string | null;
  linkedinUrl: string | null;
  githubUrl: string | null;
  reason: string | null;
  mutualInterest: boolean;
  common: string[];
  opener: string;
  /** Where an introduction between the two stands; null when nobody asked yet. */
  intro: { status: IntroStatus; incoming: boolean } | null;
}

export function toPersonCard(viewer: ParticipantProfile, match: MatchCandidate, intros: IntroRequest[]): PersonCardData {
  const other = match.participant;
  const intro = intros.find((item) => item.requesterId === other.attendeeId || item.recipientId === other.attendeeId);
  return {
    id: other.attendeeId,
    name: other.name,
    designation: other.designation,
    domain: other.domain,
    aboutMe: other.aboutMe,
    mostImpressiveBuild: other.mostImpressiveBuild,
    linkedinUrl: other.linkedinUrl ?? null,
    githubUrl: other.githubUrl ?? null,
    reason: match.reason,
    mutualInterest: match.mutualInterest,
    common: commonGround(viewer, other),
    opener: iceBreaker(viewer, other),
    intro: intro ? { status: intro.status, incoming: intro.recipientId === viewer.attendeeId } : null,
  };
}
