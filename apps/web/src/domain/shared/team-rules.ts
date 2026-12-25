import type { OrganizerRole } from "./organizer-permissions";

export const TEAM_ROLES: Record<OrganizerRole, { label: string; can: string }> = {
  owner: { label: "Owner", can: "Share ownership" },
  admin: { label: "Admin", can: "Manage events and team" },
  organizer: { label: "Organiser", can: "Help run events" },
};

export const canManageTeam = (role: OrganizerRole | null) => role === "owner" || role === "admin";

/**
 * Why one team member may not give someone a role, change it, or (role null)
 * take them off the team; null when they may. Nobody changes their own role,
 * so the owner making a change is still there afterwards and a community
 * never ends up without one.
 */
export function teamChangeRefusal(change: {
  actor: { id: string; role: OrganizerRole | null };
  /** Null for someone new. */
  member: { id: string; role: OrganizerRole } | null;
  role: OrganizerRole | null;
}): string | null {
  const { actor, member, role } = change;
  if (!canManageTeam(actor.role)) return "Only owners and admins can change the team";
  if (member?.id === actor.id) return "Ask another owner or admin to change your own place on the team";
  if (actor.role !== "owner" && (member?.role === "owner" || role === "owner")) return "Only an owner can choose or remove an owner";
  return null;
}
