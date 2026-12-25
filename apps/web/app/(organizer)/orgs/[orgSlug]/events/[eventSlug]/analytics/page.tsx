import { BRAND } from "@match-maker/brand";
import OrganizerShell, { Stats } from "@/components/organizer/OrganizerShell";
import { requireOrganizerEvent } from "@/src/lib/auth";

export default async function AnalyticsPage({ params }: { params: Promise<{ orgSlug: string; eventSlug: string }> }) {
  const { orgSlug, eventSlug } = await params;
  const { event, container } = await requireOrganizerEvent(orgSlug, eventSlug);
  const [analytics, activity] = await Promise.all([container.events.analytics(event.id), container.audit.recent(event.id)]);
  return <OrganizerShell orgSlug={orgSlug} orgName={event.organization_name} eventSlug={eventSlug} active="/analytics">
    <h1>Results</h1>
    <p className="lede">How far people got, from your list to a conversation. You see totals, never who asked to meet whom.</p>
    <Stats items={[
      ["On the list", analytics.roster], ["Invited by e-mail", analytics.invited], ["Signed in", analytics.claimed], ["Profiles ready", analytics.profiles],
      ["Asked to meet, no reply yet", analytics.pendingIntros], ["Agreed to meet", analytics.acceptedIntros],
    ]} />
    {analytics.removed > 0 && <p className="lede">{analytics.removed} removed from the event.</p>}
    <h2 className="section-title">Recent activity</h2>
    {!activity.length ? <p className="empty-state">Nothing yet. What your team does appears here, such as adding people and sending invitations.</p> : <ul className="rows">
      {activity.map((item) => <li key={item.id}><div>
        <p><strong>{ACTIVITY_LABELS[item.action] ?? item.action}</strong>{item.subjectName && <> · {item.subjectName}</>}</p>
        <p className="card-role">{item.actorName ?? BRAND.name}, {item.createdAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })}{summary(item.details)}</p>
      </div></li>)}
    </ul>}
  </OrganizerShell>;
}

const ACTIVITY_LABELS: Record<string, string> = {
  "roster.imported": "Attendees added",
  "invitations.sent": "Invitations sent",
  "access.removed": "Access removed",
  "access.restored": "Access restored",
  "event.updated": "Settings changed",
  "event.opened": "Event opened",
  "event.finished": "Event finished",
  "report.handled": "Report handled",
  "attendee.left": "Someone left and deleted their profile",
  "profile_form.updated": "Questions changed",
};

function summary(details: Record<string, unknown>): string {
  const parts = ([["attached", "added"], ["sent", "sent"], ["failed", "failed"]] as const).filter(([key]) => typeof details[key] === "number").map(([key, word]) => `${details[key]} ${word}`);
  return parts.length ? `, ${parts.join(", ")}` : "";
}
