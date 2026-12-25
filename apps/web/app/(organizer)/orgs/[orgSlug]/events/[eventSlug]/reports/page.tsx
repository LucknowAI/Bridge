import { notFound } from "next/navigation";
import OrganizerShell, { BackLink } from "@/components/organizer/OrganizerShell";
import { ActionForm } from "@/components/ui/form";
import { formatWhen } from "@/src/domain/shared/event-schedule";
import { requireOrganizerEvent } from "@/src/lib/auth";
import { setAttendeeAccessAction } from "../../../../../../actions/organizer.actions";
import { handleReportAction } from "../../../../../../actions/safety.actions";

/** What attendees asked the organiser to look at. */
export default async function ReportsPage({ params }: { params: Promise<{ orgSlug: string; eventSlug: string }> }) {
  const { orgSlug, eventSlug } = await params;
  const base = `/orgs/${orgSlug}/events/${eventSlug}`;
  const { session, event, container, can } = await requireOrganizerEvent(orgSlug, eventSlug, `${base}/reports`);
  if (!can("manageAccess")) notFound();
  const reports = await container.safety.reports(event.id, session.attendeeId);
  return <OrganizerShell orgSlug={orgSlug} orgName={event.organization_name} eventSlug={eventSlug} active="">
    <BackLink href={base}>Overview</BackLink>
    <h1>Reports</h1>
    <p className="lede">We do not say who reported, and the person who was reported is not told. Look into it calmly before you decide.</p>
    {!reports.length && <p className="empty-state">Nobody has reported anyone.</p>}
    <div className="card-list">{reports.map((report) => <article key={report.id} className="card">
      <h2>{report.reported.name}</h2>
      <p className="card-role">Reported {formatWhen(report.createdAt, event.time_zone)}</p>
      <p className="card-about">“{report.message}”</p>
      <div className="button-row card-about">
        {report.reported.removed
          ? <span className="state">Removed from the event</span>
          : <ActionForm action={setAttendeeAccessAction.bind(null, orgSlug, eventSlug, report.reported.id, true)} label="Remove from the event" pendingLabel="Removing…" look="danger" />}
        {report.handled
          ? <span className="state">Handled</span>
          : <ActionForm action={handleReportAction.bind(null, orgSlug, eventSlug, report.id)} label="Mark as handled" pendingLabel="Saving…" look="secondary" />}
      </div>
    </article>)}</div>
  </OrganizerShell>;
}
