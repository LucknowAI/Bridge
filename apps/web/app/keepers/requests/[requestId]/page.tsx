import Link from "next/link";
import { notFound } from "next/navigation";
import KeeperShell from "@/components/keepers/KeeperShell";
import { BackLink } from "@/components/organizer/OrganizerShell";
import { ActionForm } from "@/components/ui/form";
import { DEFAULT_TIME_ZONE, formatWhen } from "@/src/domain/shared/event-schedule";
import { isId } from "@/src/domain/shared/value-objects";
import { requireKeeper } from "@/src/lib/auth";
import { approveRequestAction } from "../../../actions/keeper.actions";

export default async function RequestPage({ params }: { params: Promise<{ requestId: string }> }) {
  const { container: { keepers } } = await requireKeeper();
  const { requestId } = await params;
  const [request, waiting] = await Promise.all([isId(requestId) ? keepers.findRequest(requestId) : null, keepers.countNewRequests()]);
  if (!request || request.status === "unconfirmed") notFound();
  const first = request.name.split(/\s+/)[0]!;
  const facts: Array<[string, React.ReactNode]> = [
    ["Name", request.name], ["E-mail", request.email], ["City", request.city],
    ["Website", <a key="w" href={request.website} target="_blank" rel="noopener noreferrer nofollow">{request.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</a>],
    ...(request.next_event ? [["Next event", request.next_event] as [string, React.ReactNode]] : []),
  ];
  return <KeeperShell active="/requests" waiting={waiting}>
    <BackLink href="/keepers/requests">Requests</BackLink>
    <h1>{request.community}</h1>
    <p className="lede">Asked {formatWhen(request.confirmed_at!, DEFAULT_TIME_ZONE)}. E-mail confirmed.</p>
    <section className="panel">
      <h2>What they told us</h2>
      <dl className="detail-list">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    </section>
    <section className="panel">
      {request.status === "new" ? <>
        <h2>Your decision</h2>
        <p className="lede">Look at their website first. {first} gets an e-mail with a link to create the first event.</p>
        <div className="choice-buttons">
          <ActionForm action={approveRequestAction.bind(null, request.id)} label={`Approve and invite ${first}`} pendingLabel="Approving…" />
          <a className="btn btn-secondary" href={`mailto:${request.email}?subject=${encodeURIComponent(`${request.community} on Bridge`)}`}>Write to {first} first</a>
          <Link className="btn btn-danger" href={`/keepers/requests/${request.id}/decline`}>Decline</Link>
        </div>
      </> : <>
        <h2>{request.status === "approved" ? "Approved" : "Declined"}</h2>
        <p>{formatWhen(request.decided_at!, DEFAULT_TIME_ZONE)}</p>
        {request.reason && <p>“{request.reason}”</p>}
      </>}
    </section>
  </KeeperShell>;
}
