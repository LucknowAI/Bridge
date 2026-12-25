import { BRAND } from "@match-maker/brand";
import Link from "next/link";
import OrganizerShell from "@/components/organizer/OrganizerShell";
import Tag from "@/components/ui/Tag";
import type { EventSummary } from "@/src/application/ports/event-repository";
import { formatDay } from "@/src/domain/shared/event-schedule";
import { requireOrganizationMember } from "@/src/lib/auth";

const STATUS = { open: "Open", closed: "Finished", draft: "Draft" } as const;

export default async function OrganizationEventsPage({ params }: { params: Promise<{ orgSlug: string }> }) {
  const { orgSlug } = await params;
  const { session, organization, container, isMember } = await requireOrganizationMember(orgSlug, `/orgs/${orgSlug}/events`, { allowEventOrganizers: true });
  const events = await container.events.listForOrganization(orgSlug, session.attendeeId);
  const finished = events.filter((event) => event.status === "closed").reverse();
  if (!events.length && isMember) return <Welcome orgSlug={orgSlug} name={organization.name} person={session.name} />;
  return <OrganizerShell orgSlug={orgSlug} orgName={organization.name} tab={isMember ? "events" : undefined}>
    <h1>Your events</h1>
    <p className="lede">You are a {BRAND.name} Builder for {organization.name}.</p>
    {isMember && <p><Link className="btn" href={`/orgs/${orgSlug}/events/new`}>Create event</Link></p>}
    <EventList title="Coming up" orgSlug={orgSlug} events={events.filter((event) => event.status !== "closed")} />
    <EventList title="Finished" orgSlug={orgSlug} events={finished} />
  </OrganizerShell>;
}

/** The very first visit: three steps and one button. */
function Welcome({ orgSlug, name, person }: { orgSlug: string; name: string; person: string | null }) {
  return <OrganizerShell orgSlug={orgSlug} orgName={name} tab="events">
    <h1>Welcome to {BRAND.name}{person && `, ${person.split(/\s+/)[0]}`}</h1>
    <p className="lede"><strong>{name}</strong> is ready. Three steps, and your attendees can start meeting.</p>
    <section className="panel">
      <ol className="steps" style={{ marginTop: 0 }}>
        <li><div><strong>Create your event</strong><p>Name, date and place.</p></div></li>
        <li><div><strong>Add your attendees</strong><p>Excel or CSV from any registration tool.</p></div></li>
        <li><div><strong>Open it</strong><p>We e-mail everyone their invitation.</p></div></li>
      </ol>
    </section>
    <p className="form-actions" style={{ marginTop: 20 }}><Link className="btn" href={`/orgs/${orgSlug}/events/new`}>Create my first event</Link></p>
  </OrganizerShell>;
}

function EventList({ title, orgSlug, events }: { title: string; orgSlug: string; events: EventSummary[] }) {
  if (!events.length) return null;
  return <section><h2 className="section-title">{title}</h2>
    <ul className="rows">{events.map((event) => <li key={event.id}>
      <Link className="row-link" href={`/orgs/${orgSlug}/events/${event.slug}`}>
        <span><strong>{event.name}</strong><small>{summary(event)}</small></span>
        <Tag tone={event.status === "open" ? "good" : undefined}>{STATUS[event.status]}</Tag>
      </Link>
    </li>)}</ul>
  </section>;
}

/** "9 Jan · 25 people", and for a finished event how many agreed to meet. */
function summary(event: EventSummary) {
  const people = event.people ? `${event.people} ${event.people === 1 ? "person" : "people"}` : "Nobody added yet";
  const met = event.status === "closed" && event.agreed ? `, ${event.agreed} agreed to meet` : "";
  return [event.starts_at && formatDay(event.starts_at, event.time_zone), people + met].filter(Boolean).join(" · ");
}
