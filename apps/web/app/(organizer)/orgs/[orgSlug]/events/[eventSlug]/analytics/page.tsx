import OrganizerShell from "@/components/organizer/OrganizerShell";
import { intentLabel } from "@/src/domain/participant/intent";
import { requireOrganizerEvent } from "@/src/lib/auth";

export default async function ResultsPage({ params }: { params: Promise<{ orgSlug: string; eventSlug: string }> }) {
  const { orgSlug, eventSlug } = await params;
  const { event, container } = await requireOrganizerEvent(orgSlug, eventSlug);
  const counts = await container.events.analytics(event.id);
  return <OrganizerShell orgSlug={orgSlug} orgName={event.organization_name} eventSlug={eventSlug} active="/analytics">
    <h1>Results</h1>
    <p className="lede">For your sponsors, and for planning the next one.</p>
    <Bars title="How far people got" items={[
      ["On the list", counts.roster], ["Invited by e-mail", counts.invited], ["Signed in", counts.claimed], ["Profiles ready", counts.profiles],
      ["Asked to meet", counts.asked], ["Agreed to meet", counts.acceptedIntros],
    ]} />
    {counts.goals.length > 0 && <Bars title="What people came for" items={counts.goals.map((goal) => [intentLabel(goal.intent), goal.count])} />}
    <p className="lede" style={{ marginTop: 16 }}>You see totals, never who asked to meet whom.{counts.removed > 0 && ` ${counts.removed} removed from the event.`}</p>
  </OrganizerShell>;
}

function Bars({ title, items }: { title: string; items: Array<[label: string, value: number]> }) {
  const most = Math.max(1, ...items.map(([, value]) => value));
  return <section className="panel">
    <h2>{title}</h2>
    <dl className="bars">{items.map(([label, value]) => <div key={label}>
      <dt>{label}</dt><dd>{value}</dd><span aria-hidden="true"><i style={{ width: `${(value / most) * 100}%` }} /></span>
    </div>)}</dl>
  </section>;
}
