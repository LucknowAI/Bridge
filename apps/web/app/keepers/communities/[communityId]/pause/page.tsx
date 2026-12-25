import { redirect } from "next/navigation";
import { PauseForm } from "@/components/keepers/KeeperForms";
import KeeperShell from "@/components/keepers/KeeperShell";
import { isId } from "@/src/domain/shared/value-objects";
import { requireKeeper } from "@/src/lib/auth";
import { pauseCommunityAction } from "../../../../actions/keeper.actions";

export default async function PausePage({ params }: { params: Promise<{ communityId: string }> }) {
  const { container: { keepers, communities } } = await requireKeeper();
  const { communityId } = await params;
  const community = isId(communityId) ? await keepers.findCommunity(communityId) : null;
  if (!community || community.paused_at) redirect("/keepers/communities");
  const [team, events] = await Promise.all([communities.team(community.id), keepers.eventsOf(community.id)]);
  const open = events.filter((event) => event.status === "open");
  const attendees = open.reduce((sum, event) => sum + event.people, 0);
  return <KeeperShell active="/communities">
    <h1>Pause {community.name}?</h1>
    <p className="lede">{team.length} {team.length === 1 ? "person" : "people"} on its team{open.length > 0 && `, and ${attendees} attendees of ${open.length === 1 ? open[0]!.name : `${open.length} open events`},`} cannot use it until you start it again.</p>
    <PauseForm action={pauseCommunityAction.bind(null, community.id)} name={community.name} back={`/keepers/communities/${community.id}`} />
  </KeeperShell>;
}
