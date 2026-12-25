import { notFound } from "next/navigation";
import { RoleForm } from "@/components/organizer/CommunityForms";
import OrganizerShell, { BackLink } from "@/components/organizer/OrganizerShell";
import { ActionForm } from "@/components/ui/form";
import { memberName } from "@/src/application/use-cases/manage-community";
import { teamChangeRefusal } from "@/src/domain/shared/team-rules";
import { requireOrganizationMember } from "@/src/lib/auth";
import { isId } from "@/src/domain/shared/value-objects";
import { changeRoleAction, removeTeamMemberAction } from "../../../../../actions/community.actions";

/** Changing one person's role, or taking them off the team. */
export default async function TeamMemberPage({ params }: { params: Promise<{ orgSlug: string; memberId: string }> }) {
  const { orgSlug, memberId } = await params;
  const back = `/orgs/${orgSlug}/community`;
  const { session, organization, container, role } = await requireOrganizationMember(orgSlug, back);
  const member = isId(memberId) ? await container.communities.member(organization.id, memberId) : null;
  if (!member || teamChangeRefusal({ actor: { id: session.attendeeId, role }, member, role: null })) notFound();
  return <OrganizerShell orgSlug={orgSlug} orgName={organization.name} tab="community">
    <BackLink href={back}>Your community</BackLink>
    <h1>{memberName(member)}</h1>
    {member.name && <p className="lede">{member.email}</p>}
    <section className="panel">
      <h2>What they can do</h2>
      <RoleForm action={changeRoleAction.bind(null, orgSlug, member.id)} role={member.role} byOwner={role === "owner"} />
    </section>
    <section className="panel">
      <h2>Take them off the team</h2>
      <p className="lede">They can no longer open your events or your community. Their own attendee profiles stay.</p>
      <ActionForm action={removeTeamMemberAction.bind(null, orgSlug, member.id)} label="Take off the team" pendingLabel="Removing…" look="danger" />
    </section>
  </OrganizerShell>;
}
