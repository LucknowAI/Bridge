import Link from "next/link";
import { notFound } from "next/navigation";
import KeeperShell from "@/components/keepers/KeeperShell";
import { BackLink, Stats } from "@/components/organizer/OrganizerShell";
import EventRows from "@/components/ui/EventRows";
import { ActionForm } from "@/components/ui/form";
import Tag from "@/components/ui/Tag";
import { memberName } from "@/src/application/use-cases/manage-community";
import { DEFAULT_TIME_ZONE, formatWhen } from "@/src/domain/shared/event-schedule";
import { TEAM_ROLES } from "@/src/domain/shared/team-rules";
import { isId } from "@/src/domain/shared/value-objects";
import { requireKeeper } from "@/src/lib/auth";
import { resumeCommunityAction } from "../../../actions/keeper.actions";
import { stateOf } from "../state";

const DONE: Record<string, string> = {
  invited: "Their invitation is on its way.", paused: "Paused. The owner gets your reason by e-mail.", resumed: "Started again. Everything is as it was.",
};

/** One community in totals: its events and team, never its attendees. */
export default async function KeeperCommunityPage({ params, searchParams }: { params: Promise<{ communityId: string }>; searchParams: Promise<{ done?: string }> }) {
  const { container: { keepers, communities } } = await requireKeeper();
  const { communityId } = await params;
  const { done } = await searchParams;
  const community = isId(communityId) ? await keepers.findCommunity(communityId) : null;
  if (!community) notFound();
  const [events, team, waiting] = await Promise.all([keepers.eventsOf(community.id), communities.team(community.id), keepers.countNewRequests()]);
  const state = stateOf(community);
  return <KeeperShell active="/communities" waiting={waiting}>
    <BackLink href="/keepers/communities">Communities</BackLink>
    <h1>{community.name}</h1>
    <p className="lede">{[community.city, `Joined ${formatWhen(community.created_at, DEFAULT_TIME_ZONE).split(",")[0]}`].filter(Boolean).join(" · ")}</p>
    <p className="status-line"><Tag tone={state.tone}>{state.label}</Tag></p>
    {done && DONE[done] && <p role="status" className="notice">{DONE[done]}</p>}
    <Stats items={[["Events", community.events], ["Attendees", community.attendees], ["Signed in", community.signed_in], ["Agreed to meet", community.agreed]]} />
    {events.length > 0 && <section><h2 className="section-title">Events</h2><EventRows events={events} /></section>}
    <section><h2 className="section-title">Team</h2>
      <ul className="rows">{team.map((member) => <li key={member.id} className="row-inline">
        <div><p><strong>{memberName(member)}</strong></p>{member.name && <p className="card-role">{member.email}</p>}</div>
        <Tag tone={member.role === "owner" ? "good" : undefined}>{TEAM_ROLES[member.role].label}</Tag>
      </li>)}</ul>
    </section>
    <section className="panel">
      {community.paused_at
        ? <><h2>Start it again</h2><p className="lede">Paused {formatWhen(community.paused_at, DEFAULT_TIME_ZONE)}: “{community.paused_reason}”</p>
          <ActionForm action={resumeCommunityAction.bind(null, community.id)} label="Start again" pendingLabel="Starting…" /></>
        : <><h2>Pause this community</h2><p className="lede">Its team cannot use Bridge and its events are hidden. You can undo this.</p>
          <p><Link className="btn btn-danger" href={`/keepers/communities/${community.id}/pause`}>Pause</Link></p></>}
    </section>
  </KeeperShell>;
}
