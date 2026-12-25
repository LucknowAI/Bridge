import Link from "next/link";
import KeeperShell from "@/components/keepers/KeeperShell";
import Tag from "@/components/ui/Tag";
import type { JoinRequest } from "@/src/application/ports/keeper-repository";
import { DEFAULT_TIME_ZONE, formatDay } from "@/src/domain/shared/event-schedule";
import { requireKeeper } from "@/src/lib/auth";

const day = (date: Date | null) => date ? formatDay(date, DEFAULT_TIME_ZONE) : "";

export default async function RequestsPage({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const { container: { keepers } } = await requireKeeper();
  const { done } = await searchParams;
  const requests = await keepers.listRequests();
  const waiting = requests.filter((request) => request.status === "new");
  return <KeeperShell active="/requests" waiting={waiting.length}>
    <h1>Requests</h1>
    <p className="lede">Communities that want to use Bridge.</p>
    {done === "declined" && <p role="status" className="notice">Declined. They get your reason by e-mail.</p>}
    <p><Link className="btn btn-secondary" href="/keepers/communities/new">Invite a community</Link></p>
    {!waiting.length && <p className="empty-state">Nobody is waiting.</p>}
    <List title="New" requests={waiting} />
    <List title="Decided" requests={requests.filter((request) => request.status !== "new")} />
  </KeeperShell>;
}

function List({ title, requests }: { title: string; requests: JoinRequest[] }) {
  if (!requests.length) return null;
  return <section><h2 className="section-title">{title}</h2>
    <ul className="rows">{requests.map((request) => <li key={request.id}>
      <Link className="row-link" href={`/keepers/requests/${request.id}`}>
        <span><strong>{request.community}</strong><small>{request.status === "new" ? `${request.name} · ${request.city} · ${day(request.confirmed_at)}`
          : request.status === "approved" ? `Approved ${day(request.decided_at)}` : `Declined ${day(request.decided_at)}: ${request.reason}`}</small></span>
        <Tag tone={request.status === "declined" ? undefined : "good"}>{request.status === "new" ? "New" : request.status === "approved" ? "Done" : "Declined"}</Tag>
      </Link>
    </li>)}</ul>
  </section>;
}
