import Link from "next/link";
import { EventSetupForm } from "@/components/organizer/EventForms";
import OrganizerShell, { Stats } from "@/components/organizer/OrganizerShell";
import ProfileFormSettings from "@/components/organizer/ProfileFormSettings";
import { readProfileForm } from "@/src/domain/participant/profile-form";
import { requireOrganizerEvent } from "@/src/lib/auth";
import { updateEventAction, updateProfileFormAction } from "../../../../../actions/organizer.actions";

export default async function EventDashboardPage({ params, searchParams }: {
  params: Promise<{ orgSlug: string; eventSlug: string }>;
  searchParams: Promise<{ saved?: string; form?: string }>;
}) {
  const { orgSlug, eventSlug } = await params;
  const notice = await searchParams;
  const { event, container, can } = await requireOrganizerEvent(orgSlug, eventSlug);
  const analytics = await container.events.analytics(event.id);
  const base = `/orgs/${orgSlug}/events/${eventSlug}`;
  const step = nextStep(event.status, analytics, base);

  return <OrganizerShell orgSlug={orgSlug} orgName={event.organization_name} eventSlug={eventSlug} active="">
    <h1>{event.name}</h1>
    <p className="lede">{event.description}</p>
    {step && <section className="next-step" aria-label="Next step">
      <div><h2>{step.title}</h2><p>{step.body}</p></div>
      <Link className="btn" href={step.href}>{step.action}</Link>
    </section>}
    <Stats items={[["On the list", analytics.roster], ["Signed in", analytics.claimed], ["Profiles ready", analytics.profiles], ["Agreed to meet", analytics.acceptedIntros]]} />

    <section className="panel" id="settings">
      <h2>Event settings</h2>
      {notice.saved && <p role="status" className="notice">Event settings saved.</p>}
      {can("configure") ? <EventSetupForm action={updateEventAction.bind(null, orgSlug, eventSlug)} event={{
        name: event.name, description: event.description ?? null, status: event.status, intents: event.intents, zones: event.zones,
      }} /> : <p>Only event owners and admins can change these.</p>}
    </section>
    {can("configure") && <section className="panel">
      <h2>Questions attendees answer</h2>
      <p className="lede">Turn off what you do not need. Shorter forms get finished more often.</p>
      {notice.form && <p role="status" className="notice">Questions saved. People missing a newly required answer are asked next time they open their profile.</p>}
      <ProfileFormSettings action={updateProfileFormAction.bind(null, orgSlug, eventSlug)} form={readProfileForm(event.form_config)} />
    </section>}
  </OrganizerShell>;
}

/** The one thing worth doing now; null when attendees are on their way. */
function nextStep(status: string, counts: { roster: number; invited: number; claimed: number }, base: string) {
  if (status === "closed") return null;
  // The organizer is usually on their own list, so one person is not a list yet.
  if (counts.roster <= 1) return { title: "Add your attendees", body: "Upload the list from your registration tool.", href: `${base}/roster`, action: "Add attendees" };
  if (status === "draft") return { title: "Open the event", body: "Attendees can sign in once it is open.", href: "#settings", action: "Go to settings" };
  if (!counts.invited && counts.claimed <= 1) return { title: "Tell your attendees", body: "Send invitations, or share the event link yourself.", href: `${base}/roster`, action: "Go to attendees" };
  return null;
}
