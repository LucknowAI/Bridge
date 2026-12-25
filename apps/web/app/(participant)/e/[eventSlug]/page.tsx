import { isGoogleSignInEnabled } from "@match-maker/auth";
import { BRAND } from "@match-maker/brand";
import Link from "next/link";
import type { ReactNode } from "react";
import SignIn from "@/components/SignIn";
import Brand from "@/components/ui/Brand";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { getContainer } from "@/src/composition/container";
import { signOutCurrentUser } from "../../../actions/participant.actions";
import { eventAllows } from "@/src/domain/shared/event-lifecycle";
import { formatWhen } from "@/src/domain/shared/event-schedule";

export default async function EventLandingPage({ params }: { params: Promise<{ eventSlug: string }> }) {
  const { eventSlug } = await params;
  const container = getContainer();
  const event = await container.events.findByEventSlug(eventSlug);
  if (!event) notFound();

  const session = await getSession();
  const place = <p className="door-place">{[event.starts_at && formatWhen(event.starts_at, event.time_zone), event.venue, `By ${event.organization_name}`]
    .filter(Boolean).map((line) => <span key={line as string}>{line}</span>)}</p>;
  if (!session) {
    const intro = <><h1>{event.name}</h1>{place}{event.description && <p>{event.description}</p>}</>;
    // Only the team sees a draft, so its name and place stay out of here.
    if (event.status === "draft") return <Door><NotOpenYet /></Door>;
    // A finished event still lets people in to their connections.
    return <Door>
      <SignIn returnTo={`/e/${eventSlug}`} emailLabel="Your registered e-mail" googleEnabled={isGoogleSignInEnabled()}
        intro={<>{intro}{event.status === "closed" && <p>This event has finished. Sign in to see the people you met.</p>}</>} />
    </Door>;
  }

  if (!(await container.participants.hasEventAccess(event.id, session.attendeeId))) {
    if (event.status === "draft") return <Door><NotOpenYet /></Door>;
    const removed = await container.events.rosterState(event.id, session.attendeeId) === "revoked";
    return <Door>
      <h1>{event.name}</h1>
      <p>{removed
        ? "The organiser removed this account's access to the event. Contact them if you think this is a mistake."
        : "This account is not on the list for this event. If you registered with a different e-mail, sign out and use that one, or ask the organiser to add this e-mail."}</p>
      <form action={signOutCurrentUser}><button className="btn" type="submit">Sign out</button></form>
    </Door>;
  }

  await container.events.markClaimed(event.id, session.attendeeId);
  const profile = await container.participants.findProfile(event.id, session.attendeeId);
  if (event.status === "open") redirect(profile?.profileComplete ? `/e/${eventSlug}/matches` : `/e/${eventSlug}/profile`);

  return <Door>
    <h1>{event.name}</h1>
    {place}
    {eventAllows(event.status, "viewMatches")
      ? <>
        <p>This event has finished. Your people and connections stay available, and you can still answer anyone who asked to meet you.</p>
        <Link className="btn" href={`/e/${eventSlug}/matches`}>See your people</Link>
        <Link className="btn btn-secondary" href={`/e/${eventSlug}/connections`}>Connections</Link>
      </>
      : <p>This event is not open yet. Come back when the organiser opens it.</p>}
    <form action={signOutCurrentUser} style={{ marginTop: 20 }}><button className="link-button" type="submit">Sign out</button></form>
    <p style={{ marginTop: 14 }}><Link href={`/e/${eventSlug}/leave`}>Leave and delete my profile</Link></p>
  </Door>;
}

const NotOpenYet = () => <><h1>Not open yet</h1><p>This event is not open yet. Come back when the organiser opens it.</p></>;

function Door({ children }: { children: ReactNode }) {
  return <main className="door">
    <Brand />
    {children}
    <p className="door-foot">{BRAND.poweredBy}</p>
    <p><Link href="/join">{BRAND.runYourEvent}</Link></p>
  </main>;
}
