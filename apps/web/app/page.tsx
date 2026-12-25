import { BRAND } from "@match-maker/brand";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BridgeMark } from "@/components/ui/Brand";
import LegalLinks from "@/components/ui/LegalLinks";
import { getSession } from "@/lib/session";
import { eventChoices, startingPath } from "@/src/application/use-cases/choose-event";
import { getContainer } from "@/src/composition/container";
import { signOutCurrentUser } from "./actions/participant.actions";

export const dynamic = "force-dynamic";

/** The first page. Someone already signed in goes to their event, or chooses between several. */
export default async function HomePage({ searchParams }: { searchParams: Promise<{ left?: string }> }) {
  const { left } = await searchParams;
  const session = await getSession();
  const start = session && startingPath(await eventChoices(session.attendeeId, getContainer()));
  if (start) redirect(start);

  return <main className="front">
    <div className="front-center">
      <BridgeMark />
      <h1>{BRAND.name}</h1>
      <p>{BRAND.tagline}</p>
      {left && <p role="status" className="notice">Your profile and your account are deleted.</p>}
      {session
        ? <>
          <p>You are signed in, but not on the list for any event yet. Ask your organiser to add you.</p>
          <form action={signOutCurrentUser}><button type="submit" className="btn">Sign out</button></form>
        </>
        : <Link className="btn" href="/login">Sign in</Link>}
      <Link className="btn btn-secondary" href="/join">{BRAND.runYourEvent}</Link>
    </div>
    <p className="front-foot">{BRAND.poweredBy}</p>
    <LegalLinks />
  </main>;
}
