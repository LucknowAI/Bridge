import { BRAND } from "@match-maker/brand";
import OrganizerShell, { Stats } from "@/components/organizer/OrganizerShell";
import { ActionForm } from "@/components/ui/form";
import { getEventQueueSummary } from "@/src/application/use-cases/get-match-status";
import { eventAllows } from "@/src/domain/shared/event-lifecycle";
import { requireOrganizerEvent } from "@/src/lib/auth";
import { computeEventMatchesAction } from "../../../../../../actions/organizer.actions";

export default async function MatchingPage({ params, searchParams }: {
  params: Promise<{ orgSlug: string; eventSlug: string }>;
  searchParams: Promise<{ queued?: string }>;
}) {
  const { orgSlug, eventSlug } = await params;
  const query = await searchParams;
  const { event, container } = await requireOrganizerEvent(orgSlug, eventSlug);
  const [analytics, queue] = await Promise.all([
    container.events.analytics(event.id),
    getEventQueueSummary({ eventId: event.id }, container.matchQueue),
  ]);
  const working = queue.queued + queue.running;
  const stopped = queue.failed + queue.stuck;
  return <OrganizerShell orgSlug={orgSlug} orgName={event.organization_name} eventSlug={eventSlug} active="/matching">
    <h1>Matches</h1>
    <p className="lede">{BRAND.name} builds everyone&apos;s list by itself whenever a profile is saved. You only need this page if something looks wrong.</p>
    {query.queued && <p role="status" className="notice">Updating the lists of {query.queued} people.</p>}
    <Stats items={[["Profiles ready", analytics.profiles], ["Lists up to date", queue.done], ["Being updated", working], ["Need another try", stopped]]} />
    {stopped > 0 && <p className="form-alert">{stopped} people did not get a fresh list. Update everyone to try them again.</p>}
    <section className="panel">
      {eventAllows(event.status, "computeMatches")
        ? <>
          {event.status === "draft" && <p>The event is still a draft. This also opens it to attendees.</p>}
          <ActionForm action={computeEventMatchesAction.bind(null, orgSlug, eventSlug)} look="secondary"
            label={event.status === "draft" ? "Open the event and build lists" : "Update everyone's list"} pendingLabel="Starting…" />
        </>
        : <p>This event has finished. Reopen it in the settings to update lists again.</p>}
    </section>
  </OrganizerShell>;
}
