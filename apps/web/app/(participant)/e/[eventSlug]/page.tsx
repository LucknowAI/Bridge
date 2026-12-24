import { BRAND } from "@match-maker/brand";
import Link from "next/link";
import type { ReactNode } from "react";
import Brand from "@/components/ui/Brand";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { getContainer } from "@/src/composition/container";
import { signOutCurrentUser } from "../../../actions/participant.actions";
import { eventAllows } from "@/src/domain/shared/event-lifecycle";

export default async function EventLandingPage({ params }: { params: Promise<{ eventSlug: string }> }) {
  const { eventSlug } = await params;
  const container = getContainer();
  const event = await container.events.findByEventSlug(eventSlug);
  if (!event) notFound();

  const session = await getSession();
  const returnTo = `/e/${eventSlug}/profile`;
  if (!session) {
    return <Door title={event.name}>
      <p>{event.description || "Meet the right people at this event."}</p>
      {event.status === "open"
        ? <>
          <p>See who is worth meeting before you walk in.</p>
          <Link className="btn" href={`/login?returnTo=${encodeURIComponent(returnTo)}`}>Sign in with your invited e-mail</Link>
        </>
        : <p>Registration is {event.status}.</p>}
    </Door>;
  }

  if (!(await container.participants.hasEventAccess(event.id, session.attendeeId))) {
    const removed = await container.events.rosterState(event.id, session.attendeeId) === "revoked";
    return <Door title={event.name}>
      <p>{removed
        ? "The organiser removed this account's access to the event. Contact them if you think this is a mistake."
        : "This account is not on the list for this event. If you registered with a different e-mail, sign out and use that one, or ask the organiser to add this e-mail."}</p>
      <form action={signOutCurrentUser}><button className="btn" type="submit">Sign out</button></form>
    </Door>;
  }

  await container.events.markClaimed(event.id, session.attendeeId);
  const profile = await container.participants.findProfile(event.id, session.attendeeId);
  if (event.status === "open") redirect(profile?.profileComplete ? `/e/${eventSlug}/matches` : `/e/${eventSlug}/profile`);

  return <Door title={event.name}>
    {eventAllows(event.status, "viewMatches")
      ? <>
        <p>This event has closed. Your people and connections stay available, and you can still answer anyone who asked to meet you.</p>
        <Link className="btn" href={`/e/${eventSlug}/matches`}>See your people</Link>
        <Link className="btn btn-secondary" href={`/e/${eventSlug}/connections`}>Connections</Link>
      </>
      : <p>This event has not opened yet. Come back when the organiser opens registration.</p>}
    <form action={signOutCurrentUser} style={{ marginTop: 20 }}><button className="link-button" type="submit">Sign out</button></form>
  </Door>;
}

function Door({ title, children }: { title: string; children: ReactNode }) {
  return <main className="door">
    <Brand />
    <h1>{title}</h1>
    {children}
    <p className="door-foot">{BRAND.poweredBy}</p>
  </main>;
}
