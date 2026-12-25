import { invitationState, type InvitationFacts, type InvitationState } from "../domain/participant/invitation";
import type { RosterPerson } from "./ports/event-repository";

export const factsOf = (person: RosterPerson): InvitationFacts => ({
  revokedAt: person.revoked_at, profileUpdatedAt: person.profile_updated_at, claimedAt: person.claimed_at,
  queuedAt: person.invite_queued_at, invitedAt: person.invited_at, inviteError: person.invite_error,
});
export const stateOf = (person: RosterPerson): InvitationState => invitationState(factsOf(person));

/** How each state reads, and whether it is good news or needs a look. */
export const STATES: Record<InvitationState, { label: string; tone?: "good" | "bad" }> = {
  not_invited: { label: "Not invited" },
  sending: { label: "Sending" },
  invited: { label: "Invited" },
  failed: { label: "Invitation failed", tone: "bad" },
  claimed: { label: "Signed in", tone: "good" },
  complete: { label: "Profile complete", tone: "good" },
  removed: { label: "Removed" },
};

/** Everything that happened to someone on this list, newest first. */
export function historyOf(person: RosterPerson): Array<{ what: string; when: Date }> {
  const again = person.invite_count > 1 ? `, sent ${person.invite_count} times` : "";
  const steps: Array<[string, Date | null]> = [
    ["Removed from the event", person.revoked_at],
    ["Finished their profile", person.profile_updated_at],
    ["Signed in", person.claimed_at],
    ["Reminded", person.reminded_at],
    [`Invited${again}`, person.invited_at],
    ["Invitation failed", person.invite_error ? person.invite_queued_at : null],
    ["Added to the list", person.added_at],
  ];
  return steps.flatMap(([what, when]) => when ? [{ what, when }] : []).sort((a, b) => b.when.getTime() - a.when.getTime());
}
