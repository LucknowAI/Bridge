import Link from "next/link";
import type { ReactNode } from "react";
import OrganizerShell, { BackLink, Stats } from "@/components/organizer/OrganizerShell";
import CopyLink from "@/components/ui/CopyLink";
import { ActionForm } from "@/components/ui/form";
import Tag from "@/components/ui/Tag";
import type { EventRecord } from "@/src/application/ports/event-repository";
import { REMIND_EVERY_HOURS } from "@/src/domain/participant/invitation";
import { FINISH_AFTER_DAYS } from "@/src/domain/shared/event-lifecycle";
import { eventUrl } from "@/lib/urls";
import { whenAndWhere } from "@/src/domain/shared/event-schedule";
import { requireOrganizerEvent } from "@/src/lib/auth";
import { setEventStatusAction } from "../../../../../actions/organizer.actions";

const STATUS = {
  draft: { label: "Draft", text: "Only your team sees it." },
  open: { label: "Open", text: "Attendees can sign in." },
  closed: { label: "Finished", text: "People keep their lists and connections. Nobody can ask to meet someone new." },
} as const;

/** One event at a glance: what is left to do before it opens, then how it is going. */
export default async function EventOverviewPage({ params }: { params: Promise<{ orgSlug: string; eventSlug: string }> }) {
  const { orgSlug, eventSlug } = await params;
  const { session, event, container, can } = await requireOrganizerEvent(orgSlug, eventSlug);
  const [counts, reports, toRemind] = await Promise.all([
    container.events.analytics(event.id),
    can("manageAccess") ? container.safety.openReports(event.id, session.attendeeId) : 0,
    event.status === "open" ? container.events.countToRemind(event.id, REMIND_EVERY_HOURS) : 0,
  ]);
  const base = `/orgs/${orgSlug}/events/${eventSlug}`;
  const setStatus = (status: "open" | "closed") => setEventStatusAction.bind(null, orgSlug, eventSlug, status);

  return <OrganizerShell orgSlug={orgSlug} orgName={event.organization_name} eventSlug={eventSlug} active="">
    <BackLink href={`/orgs/${orgSlug}/events`}>Your events</BackLink>
    <h1>{event.name}</h1>
    <p className="lede">{whenAndWhere(event) || "No date or venue yet"}</p>
    <p className="status-line"><Tag tone={event.status === "open" ? "good" : undefined}>{STATUS[event.status].label}</Tag> {STATUS[event.status].text}</p>

    {event.status === "draft"
      ? <Setup event={event} people={counts.roster} base={base} canOpen={can("configure")} />
      : <>
        <Stats items={[["On the list", counts.roster], ["Signed in", counts.claimed], ["Profiles ready", counts.profiles], ["Agreed to meet", counts.acceptedIntros]]} />
        <ToDo notInvited={event.status === "open" ? counts.notInvited : 0} failed={event.status === "open" ? counts.inviteFailed : 0} toRemind={toRemind} reports={reports} base={base} />
      </>}

    {event.status === "open" && <section className="panel">
      <h2>Event link</h2>
      <div className="link-form"><CopyLink label="Share this with your attendees" url={eventUrl(eventSlug)} /></div>
      <p className="card-links"><Link href={`${base}/qr`}>QR code for the door</Link><Link href={`/e/${eventSlug}`}>See the page</Link></p>
    </section>}
    {event.status === "closed" && can("configure") && <section className="panel">
      <h2>Need it again?</h2>
      <p className="lede">Open it to let people ask to meet again. It finishes by itself after {FINISH_AFTER_DAYS} days.</p>
      <ActionForm action={setStatus("open")} label="Open it again" pendingLabel="Opening…" look="secondary" />
    </section>}
  </OrganizerShell>;
}

/** The four steps from a new event to an open one. The organiser is on their own list, so one person is not a list yet. */
function Setup({ event, people, base, canOpen }: { event: EventRecord; people: number; base: string; canOpen: boolean }) {
  const dated = Boolean(event.starts_at && event.ends_at && event.venue);
  const listed = people > 1;
  return <section className="panel">
    <h2>Get your event ready</h2>
    <ol className="steps">
      <Step title="Name, date and place" done={dated} text={dated ? "Done." : "Attendees see these first."}>
        {!dated && <Link className="btn" href={`${base}/settings`}>Add them</Link>}
      </Step>
      <Step title="Add your attendees" done={listed} text={listed ? `${people} people on the list.` : "Excel or CSV from any registration tool."}>
        <Link className={listed ? "btn btn-secondary" : "btn"} href={`${base}/roster`}>{listed ? "See the list" : "Add attendees"}</Link>
      </Step>
      <Step title="Check what people can come for" text="We filled this in. Change it if you like.">
        <Link className="btn btn-secondary" href={`${base}/settings#goals`}>Check</Link>
      </Step>
      <Step title="Open the event" text="We can e-mail everyone their invitation.">
        {dated && canOpen && <Link className={listed ? "btn" : "btn btn-secondary"} href={`${base}/open`}>Open the event</Link>}
      </Step>
    </ol>
  </section>;
}

function Step({ title, text, done = false, children }: { title: string; text: string; done?: boolean; children?: ReactNode }) {
  return <li className={done ? "step-done" : undefined}><div><strong>{title}</strong><p>{text}</p>{children}</div></li>;
}

/** What still needs the organiser, most useful first; nothing when all is well. */
function ToDo({ notInvited, failed, toRemind, reports, base }: { notInvited: number; failed: number; toRemind: number; reports: number; base: string }) {
  const some = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
  const items = [
    reports > 0 && { title: `${some(reports, "report", "reports")} to read`, text: "Someone needs your help.", href: `${base}/reports`, action: "Read" },
    toRemind > 0 && { title: `${some(toRemind, "person is", "people are")} not ready yet`, text: "Invited, but no finished profile.", href: `${base}/roster#invite`, action: "Remind them" },
    notInvited > 0 && { title: `${some(notInvited, "person is", "people are")} not invited yet`, text: "They cannot know about the event.", href: `${base}/roster#invite`, action: "Invite them" },
    failed > 0 && { title: `${some(failed, "invitation", "invitations")} failed`, text: "The address was refused.", href: `${base}/roster?show=failed`, action: "See who" },
  ].filter((item) => item !== false);
  if (!items.length) return null;
  return <section className="panel">
    <h2>To do</h2>
    <ul className="todo">{items.map((item) => <li key={item.title}>
      <div><strong>{item.title}</strong><p>{item.text}</p></div><Link className="btn btn-secondary" href={item.href}>{item.action}</Link>
    </li>)}</ul>
  </section>;
}
