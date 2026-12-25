/**
 * Where an attendee stands for one event, as the organiser sees it. Removed
 * overrides everything; otherwise the furthest step reached wins.
 */
export type InvitationState = "removed" | "complete" | "claimed" | "failed" | "sending" | "invited" | "not_invited";

/** Someone can be invited again after this much time. */
export const RESEND_AFTER_MINUTES = 10;
/** Nobody is reminded to finish their profile more often than this. */
export const REMIND_EVERY_HOURS = 24;

/**
 * Invitations sent to people one by one, by the organisers of one community
 * in 24 hours. Enough for a busy day at the door, too few to use Bridge for
 * writing to strangers.
 */
export const INVITES_A_DAY = { toOneAddress: 5, together: 300 };

export interface InvitationFacts {
  revokedAt: Date | null;
  profileUpdatedAt: Date | null;
  claimedAt: Date | null;
  queuedAt: Date | null;
  invitedAt: Date | null;
  inviteError: string | null;
}

export function invitationState(facts: InvitationFacts): InvitationState {
  if (facts.revokedAt) return "removed";
  if (facts.profileUpdatedAt) return "complete";
  if (facts.claimedAt) return "claimed";
  if (facts.inviteError) return "failed";
  if (facts.queuedAt && facts.queuedAt > (facts.invitedAt ?? new Date(0))) return "sending";
  return facts.invitedAt ? "invited" : "not_invited";
}

/** Whether the organiser can send this attendee an invitation now. */
export function canInvite(facts: InvitationFacts, now = Date.now()): boolean {
  const state = invitationState(facts);
  if (state === "failed" || state === "not_invited") return true;
  const last = Math.max(facts.invitedAt?.getTime() ?? 0, facts.queuedAt?.getTime() ?? 0);
  return (state === "invited" || state === "sending") && now - last >= RESEND_AFTER_MINUTES * 60_000;
}
