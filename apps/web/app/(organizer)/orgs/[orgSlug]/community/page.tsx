import Link from "next/link";
import { AddTeamMemberForm, CommunityDetailsForm } from "@/components/organizer/CommunityForms";
import OrganizerShell from "@/components/organizer/OrganizerShell";
import { ActionForm } from "@/components/ui/form";
import Tag from "@/components/ui/Tag";
import { memberName } from "@/src/application/use-cases/manage-community";
import { DEFAULT_TIME_ZONE, formatDay } from "@/src/domain/shared/event-schedule";
import { canManageTeam, TEAM_ROLES, teamChangeRefusal } from "@/src/domain/shared/team-rules";
import { requireOrganizationMember } from "@/src/lib/auth";
import { addTeamMemberAction, inviteTeamMemberAgainAction, updateCommunityAction } from "../../../../actions/community.actions";

const DONE: Record<string, string> = {
  saved: "Saved.", invited: "Their invitation is on its way.", changed: "Their role is changed.", removed: "They are off the team and can no longer open your events.",
};

export default async function CommunityPage({ params, searchParams }: { params: Promise<{ orgSlug: string }>; searchParams: Promise<{ done?: string }> }) {
  const { orgSlug } = await params;
  const { done } = await searchParams;
  const { session, organization, container, role } = await requireOrganizationMember(orgSlug, `/orgs/${orgSlug}/community`);
  const team = await container.communities.team(organization.id);
  const manages = canManageTeam(role);
  const actor = { id: session.attendeeId, role };
  return <OrganizerShell orgSlug={orgSlug} orgName={organization.name} tab="community">
    <h1>Your community</h1>
    <p className="lede">Attendees see the name on your events.</p>
    {done && DONE[done] && <p role="status" className="notice">{DONE[done]}</p>}
    {manages && <section className="panel">
      <h2>Details</h2>
      <CommunityDetailsForm action={updateCommunityAction.bind(null, orgSlug)} community={organization} />
    </section>}

    <h2 className="section-title">Your team</h2>
    <ul className="rows">{team.map((member) => <li key={member.id} className="row-person">
      <div>
        <p><strong>{memberName(member)}</strong>{member.id === session.attendeeId && " (you)"}</p>
        {member.name && <p className="card-role">{member.email}</p>}
        {!member.signed_in && member.invited_at && <p className="card-role">Invited {formatDay(member.invited_at, DEFAULT_TIME_ZONE)}</p>}
      </div>
      <div className="row-end">
        <Tag tone={member.role === "owner" && member.signed_in ? "good" : undefined}>{member.signed_in ? TEAM_ROLES[member.role].label : "Waiting"}</Tag>
        {manages && !member.signed_in && <ActionForm action={inviteTeamMemberAgainAction.bind(null, orgSlug, member.id)} label="Invite again" pendingLabel="Sending…" look="secondary" />}
        {!teamChangeRefusal({ actor, member, role: null }) && <Link className="btn btn-secondary" href={`/orgs/${orgSlug}/community/${member.id}`}>Change<span className="visually-hidden"> {memberName(member)}</span></Link>}
      </div>
    </li>)}</ul>

    {manages && <section className="panel">
      <h2>Add someone to your team</h2>
      <AddTeamMemberForm action={addTeamMemberAction.bind(null, orgSlug)} byOwner={role === "owner"} />
    </section>}
  </OrganizerShell>;
}
