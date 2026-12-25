import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import OrganizerShell from "@/components/organizer/OrganizerShell";
import { ActionForm } from "@/components/ui/form";
import { requireOrganizerEvent } from "@/src/lib/auth";
import { setEventStatusAction } from "../../../../../../actions/organizer.actions";

/** Asks once before an event is finished. */
export default async function FinishEventPage({ params }: { params: Promise<{ orgSlug: string; eventSlug: string }> }) {
  const { orgSlug, eventSlug } = await params;
  const base = `/orgs/${orgSlug}/events/${eventSlug}`;
  const { event, can } = await requireOrganizerEvent(orgSlug, eventSlug, `${base}/finish`);
  if (!can("configure")) notFound();
  if (event.status !== "open") redirect(base);
  return <OrganizerShell orgSlug={orgSlug} orgName={event.organization_name} eventSlug={eventSlug} active="/settings">
    <h1>Finish {event.name}?</h1>
    <p className="lede">Everyone keeps their list and their connections. Nobody can ask to meet someone new. You can open it again later.</p>
    <div className="choice-buttons">
      <ActionForm action={setEventStatusAction.bind(null, orgSlug, eventSlug, "closed")} label="Finish event" pendingLabel="Finishing…" />
      <Link className="btn btn-secondary" href={`${base}/settings`}>Keep it open</Link>
    </div>
  </OrganizerShell>;
}
