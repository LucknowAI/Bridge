import { InviteCommunityForm } from "@/components/keepers/KeeperForms";
import KeeperShell from "@/components/keepers/KeeperShell";
import { BackLink } from "@/components/organizer/OrganizerShell";
import { requireKeeper } from "@/src/lib/auth";
import { inviteCommunityAction } from "../../../actions/keeper.actions";

export default async function InviteCommunityPage() {
  const { container: { keepers } } = await requireKeeper();
  return <KeeperShell active="/communities" waiting={await keepers.countNewRequests()}>
    <BackLink href="/keepers/communities">Communities</BackLink>
    <h1>Invite a community</h1>
    <p className="lede">For people you already know. No request needed.</p>
    <InviteCommunityForm action={inviteCommunityAction} />
  </KeeperShell>;
}
