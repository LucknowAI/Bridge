import Link from "next/link";
import { EventSettingsForm } from "@/components/organizer/EventForms";
import OrganizerShell from "@/components/organizer/OrganizerShell";
import { FINISH_AFTER_DAYS } from "@/src/domain/shared/event-lifecycle";
import { toLocalInput } from "@/src/domain/shared/event-schedule";
import { requireOrganizerEvent } from "@/src/lib/auth";
import { updateEventAction } from "../../../../../../actions/organizer.actions";

export default async function EventSettingsPage({ params, searchParams }: {
  params: Promise<{ orgSlug: string; eventSlug: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const { orgSlug, eventSlug } = await params;
  const { saved } = await searchParams;
  const { event, can } = await requireOrganizerEvent(orgSlug, eventSlug, `/orgs/${orgSlug}/events/${eventSlug}/settings`);
  return <OrganizerShell orgSlug={orgSlug} orgName={event.organization_name} eventSlug={eventSlug} active="/settings">
    <h1>Settings</h1>
    <p className="lede">{event.name}</p>
    {saved && <p role="status" className="notice">Changes saved.</p>}
    {!can("configure") ? <p className="empty-state">Only event owners and admins can change these.</p> : <>
      <EventSettingsForm action={updateEventAction.bind(null, orgSlug, eventSlug)} event={{
        name: event.name, description: event.description, venue: event.venue, intents: event.intents, zones: event.zones,
        startsAt: toLocalInput(event.starts_at, event.time_zone), endsAt: toLocalInput(event.ends_at, event.time_zone),
      }} />
      {event.status === "open" && <section className="panel">
        <h2>Finish</h2>
        <ul className="todo"><li>
          <div><strong>Finish event</strong><p>Bridge does this by itself, {FINISH_AFTER_DAYS} days after it ends.</p></div>
          <Link className="btn btn-secondary" href={`/orgs/${orgSlug}/events/${eventSlug}/finish`}>Finish now</Link>
        </li></ul>
      </section>}
    </>}
  </OrganizerShell>;
}
