import { BRAND } from "@match-maker/brand";
import Link from "next/link";
import OrganizerShell from "@/components/organizer/OrganizerShell";
import { requireOrganizationMember } from "@/src/lib/auth";

const STATUS = { open: "Open", closed: "Finished", draft: "Draft" } as const;

export default async function OrganizationEventsPage({ params }: { params: Promise<{ orgSlug: string }> }) {
  const { orgSlug } = await params;
  const { session, organization, container, isMember } = await requireOrganizationMember(orgSlug, `/orgs/${orgSlug}/events`, { allowEventOrganizers: true });
  const events = await container.events.listForOrganization(orgSlug, session.attendeeId);
  return <OrganizerShell orgSlug={orgSlug} orgName={organization.name}>
    <h1>Your events</h1>
    <p className="lede">You are a {BRAND.name} Builder for {organization.name}.</p>
    {isMember && <p><Link className="btn" href={`/orgs/${orgSlug}/events/new`}>Create event</Link></p>}
    {events.length
      ? <ul className="rows">{events.map((event) => <li key={event.id}>
        <Link className="row-link" href={`/orgs/${orgSlug}/events/${event.slug}`}><strong>{event.name}</strong><span className="tag">{STATUS[event.status]}</span></Link>
      </li>)}</ul>
      : <p className="empty-state">No events yet. Create the first one, then add your attendee list.</p>}
  </OrganizerShell>;
}
