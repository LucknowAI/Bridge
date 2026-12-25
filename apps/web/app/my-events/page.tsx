import { BRAND } from "@match-maker/brand";
import Link from "next/link";
import { redirect } from "next/navigation";
import Brand from "@/components/ui/Brand";
import SignOutButton from "@/components/ui/SignOutButton";
import { getSession } from "@/lib/session";
import { communityPath, eventChoices, eventPath, KEEPERS_PATH } from "@/src/application/use-cases/choose-event";
import { getContainer } from "@/src/composition/container";
import { whenAndWhere } from "@/src/domain/shared/event-schedule";

const STATUS = { open: "Open", closed: "Finished", draft: "Not open yet" } as const;

/**
 * One event at a time: someone who is on several picks here, after signing in
 * or by pressing the event's name at the top of any page.
 */
export default async function MyEventsPage({ searchParams }: { searchParams: Promise<{ go?: string; left?: string }> }) {
  const session = await getSession();
  if (!session) redirect("/login?returnTo=%2Fmy-events");
  const { communities, keeper, open, others } = await eventChoices(session.attendeeId, getContainer());
  const places = [
    ...open.map((event) => ({ path: eventPath(event.slug), name: event.name, detail: whenAndWhere(event) || "Open now" })),
    ...communities.map((community) => ({ path: communityPath(community.slug), name: community.name, detail: "You run events here" })),
    ...(keeper ? [{ path: KEEPERS_PATH, name: `${BRAND.name} Keepers`, detail: "Look after every community" }] : []),
  ];
  // Only a place on this person's own list is followed.
  const { go, left } = await searchParams;
  if (places.some((place) => place.path === go)) redirect(go!);

  return <div className="shell">
    <header className="shell-top"><Brand /><span className="shell-event" /><SignOutButton /></header>
    <main>
      {left && <p role="status" className="notice" style={{ margin: "0 0 20px" }}>You have left the event. Your profile there is deleted.</p>}
      <h1>{places.length ? "Which event are you here for?" : "Your events"}</h1>
      {places.length > 0 && <form method="get">
        <fieldset className="big-choices">
          <legend className="visually-hidden">Events open now</legend>
          {places.map((place, index) => <label key={place.path} className="big-choice">
            <input type="radio" name="go" value={place.path} defaultChecked={index === 0} />
            <span><strong>{place.name}</strong><small>{place.detail}</small></span>
          </label>)}
        </fieldset>
        <div className="form-actions"><button type="submit" className="btn">Continue</button></div>
      </form>}
      {!places.length && !others.length && <p className="empty-state">You are not on the list for any event yet. Ask the organiser to add you.</p>}
      {others.length > 0 && <section>
        {places.length > 0 && <h2 className="section-title">Your other events</h2>}
        <ul className="rows">{others.map((event) => <li key={event.slug}>
          <Link className="row-link" href={eventPath(event.slug)}><strong>{event.name}</strong><span className="tag">{STATUS[event.status]}</span></Link>
        </li>)}</ul>
      </section>}
      {!communities.length && <section className="panel run-card">
        <div><h2>Running an event yourself?</h2><p className="lede">Help your attendees meet the right people.</p></div>
        <Link className="btn btn-secondary" href="/join">{BRAND.runYourEvent}</Link>
      </section>}
    </main>
  </div>;
}
