import { redirect } from "next/navigation";
import { DeclineForm } from "@/components/keepers/KeeperForms";
import KeeperShell from "@/components/keepers/KeeperShell";
import { isId } from "@/src/domain/shared/value-objects";
import { requireKeeper } from "@/src/lib/auth";
import { declineRequestAction } from "../../../../actions/keeper.actions";

export default async function DeclinePage({ params }: { params: Promise<{ requestId: string }> }) {
  const { container: { keepers } } = await requireKeeper();
  const { requestId } = await params;
  const request = isId(requestId) ? await keepers.findRequest(requestId) : null;
  if (request?.status !== "new") redirect("/keepers/requests");
  return <KeeperShell active="/requests">
    <h1>Decline {request.community}?</h1>
    <p className="lede">{request.name.split(/\s+/)[0]} gets an e-mail with your reason. They can ask again.</p>
    <DeclineForm action={declineRequestAction.bind(null, request.id)} back={`/keepers/requests/${request.id}`} />
  </KeeperShell>;
}
