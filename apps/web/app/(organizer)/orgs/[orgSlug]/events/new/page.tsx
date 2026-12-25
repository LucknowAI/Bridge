import { NewEventForm } from "@/components/organizer/EventForms";
import OrganizerShell, { BackLink } from "@/components/organizer/OrganizerShell";
import { requireOrganizationMember } from "@/src/lib/auth";
import { createEventAction } from "../../../../../actions/organizer.actions";

export default async function NewEventPage({ params }: { params: Promise<{ orgSlug: string }> }) {
  const { orgSlug } = await params;
  const { organization } = await requireOrganizationMember(orgSlug, `/orgs/${orgSlug}/events/new`);
  return <OrganizerShell orgSlug={orgSlug} orgName={organization.name} tab="events">
    <BackLink href={`/orgs/${orgSlug}/events`}>Your events</BackLink>
    <h1>Create an event</h1>
    <p className="lede">Only your team sees it until you open it.</p>
    <NewEventForm action={createEventAction.bind(null, orgSlug)} />
  </OrganizerShell>;
}
