import Link from "next/link";
import { redirect } from "next/navigation";
import { BridgeMark } from "@/components/ui/Brand";
import { getSession } from "@/lib/session";
import { getContainer } from "@/src/composition/container";
import { signOutCurrentUser } from "./actions/participant.actions";

export const dynamic = "force-dynamic";

/** The first page. Someone already signed in goes straight to their event. */
export default async function HomePage() {
  const session = await getSession();
  const start = session && await getContainer().events.startingPoint(session.attendeeId);
  if (start) redirect("eventSlug" in start ? `/e/${start.eventSlug}` : `/orgs/${start.organizationSlug}/events`);

  return <main className="front">
    <div className="front-center">
      <BridgeMark />
      <h1>Bridge</h1>
      <p>Know who to meet at your event, and what to say first.</p>
      {session
        ? <>
          <p>You are signed in, but not on the list for any event yet. Ask your organizer to add you.</p>
          <form action={signOutCurrentUser}><button type="submit" className="btn">Sign out</button></form>
        </>
        : <Link className="btn" href="/login">Sign in</Link>}
    </div>
    <p className="front-foot">Powered by UPAI Labs Foundation</p>
  </main>;
}
