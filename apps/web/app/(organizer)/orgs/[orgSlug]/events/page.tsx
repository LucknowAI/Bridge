import { BRAND } from "@match-maker/brand";
import Link from "next/link";
import OrganizerShell from "@/components/organizer/OrganizerShell";
import EventRows from "@/components/ui/EventRows";
import type { EventSummary } from "@/src/application/ports/event-repository";
import { requireOrganizationMember } from "@/src/lib/auth";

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
  return <section><h2 className="section-title">{title}</h2><EventRows events={events} href={(event) => `/orgs/${orgSlug}/events/${event.slug}`} /></section>;
}
