import Link from "next/link";
import { redirect } from "next/navigation";
import Brand from "@/components/ui/Brand";
import SignOutButton from "@/components/ui/SignOutButton";
import { getSession } from "@/lib/session";
import { getContainer } from "@/src/composition/container";

const STATUS = { open: "Open", closed: "Finished", draft: "Not open yet" } as const;

/** Every event this person is on the list for, so someone in several can switch. */
export default async function MyEventsPage() {
  const session = await getSession();
  if (!session) redirect("/login?returnTo=%2Fmy-events");
  const { events } = getContainer();
  const [attending, start] = await Promise.all([events.listForAttendee(session.attendeeId), events.startingPoint(session.attendeeId)]);
  return <div className="shell">
    <header className="shell-top"><Brand /><span className="shell-event" /><SignOutButton /></header>
    <main>
      <h1>Your events</h1>
      {attending.length
        ? <ul className="rows">{attending.map((event) => <li key={event.slug}>
          <Link className="row-link" href={`/e/${event.slug}`}><strong>{event.name}</strong><span className="tag">{STATUS[event.status]}</span></Link>
        </li>)}</ul>
        : <p className="empty-state">You are not on the list for any event yet. Ask the organizer to add you.</p>}
      {start && "organizationSlug" in start && <p><Link href={`/orgs/${start.organizationSlug}/events`}>Events you organize</Link></p>}
    </main>
  </div>;
}
