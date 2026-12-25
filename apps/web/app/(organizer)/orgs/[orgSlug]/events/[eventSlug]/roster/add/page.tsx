import { notFound } from "next/navigation";
import OrganizerShell, { BackLink } from "@/components/organizer/OrganizerShell";
import RosterImport from "@/components/organizer/RosterImport";
import { requireOrganizerEvent } from "@/src/lib/auth";
import { checkRosterAction, importEventRosterAction } from "../../../../../../../actions/organizer.actions";

export default async function AddListPage({ params }: { params: Promise<{ orgSlug: string; eventSlug: string }> }) {
  const { orgSlug, eventSlug } = await params;
  const roster = `/orgs/${orgSlug}/events/${eventSlug}/roster`;
  const { event, can } = await requireOrganizerEvent(orgSlug, eventSlug, `${roster}/add`);
  if (!can("importRoster")) notFound();
  return <OrganizerShell orgSlug={orgSlug} orgName={event.organization_name} eventSlug={eventSlug} active="/roster">
    <BackLink href={roster}>Attendees</BackLink>
    <RosterImport check={checkRosterAction.bind(null, orgSlug, eventSlug)} add={importEventRosterAction.bind(null, orgSlug, eventSlug)} />
  </OrganizerShell>;
}
