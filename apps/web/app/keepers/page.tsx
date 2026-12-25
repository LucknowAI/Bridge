import Link from "next/link";
import KeeperShell from "@/components/keepers/KeeperShell";
import { Stats } from "@/components/organizer/OrganizerShell";
import EventRows from "@/components/ui/EventRows";
import { DEFAULT_TIME_ZONE, formatDay } from "@/src/domain/shared/event-schedule";
import { requireKeeper } from "@/src/lib/auth";

export default async function KeeperOverviewPage() {
  const { container: { keepers } } = await requireKeeper();
  const [totals, requests, events] = await Promise.all([keepers.totals(), keepers.listRequests(), keepers.eventsComingUp()]);
  const waiting = requests.filter((request) => request.status === "new");
  return <KeeperShell active="" waiting={waiting.length}>
    <h1>All of Bridge</h1>
    <p className="lede">You are a Bridge Keeper.</p>
    <Stats items={[["Want to join", waiting.length], ["Communities", totals.communities], ["Events", totals.events], ["Attendees", totals.attendees]]} />
    {waiting.length > 0 && <section><h2 className="section-title">Waiting for you</h2>
      <ul className="rows">{waiting.map((request) => <li key={request.id} className="row-inline">
        <div><p><strong>{request.community}</strong></p><p className="card-role">Asked {formatDay(request.confirmed_at!, DEFAULT_TIME_ZONE)}</p></div>
        <Link className="btn" href={`/keepers/requests/${request.id}`}>Review<span className="visually-hidden"> {request.community}</span></Link>
      </li>)}</ul>
    </section>}
    {events.length > 0 && <section><h2 className="section-title">Events coming up</h2><EventRows events={events} withCommunity /></section>}
  </KeeperShell>;
}
