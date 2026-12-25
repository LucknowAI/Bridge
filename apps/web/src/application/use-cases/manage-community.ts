import { RESEND_AFTER_MINUTES } from "../../domain/participant/invitation";
import { parseProfileLink } from "../../domain/participant/profile-links";
import type { OrganizerRole } from "../../domain/shared/organizer-permissions";
import { canManageTeam, TEAM_ROLES, teamChangeRefusal } from "../../domain/shared/team-rules";
import { boundedText, checkAll, emailAddress, LIMITS, ValidationError } from "../../domain/shared/validation";
import type { AuditLog } from "../ports/audit-log";
import type { Community, CommunityRepository, TeamMember } from "../ports/community-repository";
import type { RateLimiter } from "../ports/rate-limiter";
import { countInvitation } from "./limit-invitations";

interface Dependencies { communities: CommunityRepository; audit?: AuditLog }
interface Inviting extends Dependencies { limiter: RateLimiter }
interface By { community: Community; actorId: string }

const roleOf = async ({ community, actorId }: By, { communities }: Dependencies) => (await communities.member(community.id, actorId))?.role ?? null;

export interface CommunityForm { name: string; city: string; website: string }

/** What is known about a community, checked the same way when it joins and when it changes. */
export function communityChecks(form: CommunityForm, options: { websiteRequired?: boolean } = {}) {
  return {
    name: () => boundedText(form.name, "name", "Community or company", LIMITS.communityName, { required: true, min: 2 })!,
    city: () => boundedText(form.city, "city", "City", LIMITS.city, { required: true })!,
    website: () => {
      if (!form.website.trim() && !options.websiteRequired) return null;
      const url = parseProfileLink("portfolioUrl", form.website);
      if (!url) throw new ValidationError("website", "Enter a web address, for example your-community.org");
      return url;
    },
  };
}

export async function updateCommunity(input: By & { form: CommunityForm }, dependencies: Dependencies): Promise<void> {
  if (!canManageTeam(await roleOf(input, dependencies))) throw new Error("Only owners and admins can change this");
  await dependencies.communities.update(input.community.id, checkAll(communityChecks(input.form)));
  await dependencies.audit?.record({ actorId: input.actorId, action: "community.updated", details: { communityId: input.community.id } });
}

export async function addTeamMember(input: By & { email: string; role: string }, dependencies: Inviting): Promise<void> {
  const role = asRole(input.role);
  refuse(teamChangeRefusal({ actor: { id: input.actorId, role: await roleOf(input, dependencies) }, member: null, role }));
  const email = emailAddress(input.email);
  await countInvitation(dependencies.limiter, input.community.id, email);
  if (!(await dependencies.communities.addMember({ communityId: input.community.id, email, role, invitedBy: input.actorId }))) {
    throw new ValidationError("email", "They are on your team already");
  }
  await dependencies.audit?.record({ actorId: input.actorId, action: "team.added", details: { communityId: input.community.id, role } });
}

export async function inviteTeamMemberAgain(input: By & { memberId: string }, dependencies: Inviting): Promise<void> {
  if (!canManageTeam(await roleOf(input, dependencies))) throw new Error("Only owners and admins can change the team");
  const member = await dependencies.communities.member(input.community.id, input.memberId);
  if (!member) throw new Error("They are not on your team");
  await countInvitation(dependencies.limiter, input.community.id, member.email);
  if (!(await dependencies.communities.inviteAgain(input.community.id, input.memberId, RESEND_AFTER_MINUTES))) {
    throw new Error(`They were invited less than ${RESEND_AFTER_MINUTES} minutes ago. Give it a moment.`);
  }
}

/** Gives a member another role, or with null takes them off the team. */
export async function changeTeamMember(input: By & { memberId: string; role: string | null }, dependencies: Dependencies): Promise<void> {
  const { community, actorId, memberId } = input;
  const role = input.role === null ? null : asRole(input.role);
  const member = await dependencies.communities.member(community.id, memberId);
  if (!member) throw new Error("They are not on your team");
  refuse(teamChangeRefusal({ actor: { id: actorId, role: await roleOf(input, dependencies) }, member, role }));
  const done = role ? await dependencies.communities.setRole(community.id, memberId, role) : await dependencies.communities.removeMember(community.id, memberId);
  if (!done) throw new Error("A community needs at least one owner");
  await dependencies.audit?.record({ actorId, action: role ? "team.role_changed" : "team.removed", subjectId: memberId, details: { communityId: community.id, role } });
}

export const memberName = (member: TeamMember) => member.name ?? member.email;

function asRole(value: string): OrganizerRole {
  if (!(value in TEAM_ROLES)) throw new ValidationError("role", "Choose what they can do");
  return value as OrganizerRole;
}

function refuse(reason: string | null) {
  if (reason) throw new Error(reason);
}
