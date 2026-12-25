import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import OrganizerShell from "@/components/organizer/OrganizerShell";
import { ActionForm } from "@/components/ui/form";
import { requireOrganizerEvent } from "@/src/lib/auth";
import { setEventStatusAction } from "../../../../../../actions/organizer.actions";

/** Asks once before a draft opens, and says how many people get an e-mail. */
export default async function OpenEventPage({ params }: { params: Promise<{ orgSlug: string; eventSlug: string }> }) {
  const { orgSlug, eventSlug } = await params;
  const base = `/orgs/${orgSlug}/events/${eventSlug}`;
  const { event, container, can } = await requireOrganizerEvent(orgSlug, eventSlug, `${base}/open`);
  if (!can("configure")) notFound();
  if (event.status !== "draft") redirect(base);
  const { notInvited } = await container.events.analytics(event.id);
  return <OrganizerShell orgSlug={orgSlug} orgName={event.organization_name} eventSlug={eventSlug} active="">
    <h1>Open {event.name}?</h1>
    <p className="lede">Everyone on your list can sign in and see who to meet.</p>
    <div className="choice-buttons">
      <ActionForm action={setEventStatusAction.bind(null, orgSlug, eventSlug, "open")} label="Open the event" pendingLabel="Opening…">
        {notInvited > 0 && <label className="switch" style={{ flexBasis: "100%" }}>
          <input type="checkbox" name="invite" defaultChecked />
          <span>E-mail {notInvited === 1 ? "1 person" : `all ${notInvited} people`} their invitation now<small>Without it, share the event link yourself or invite them later.</small></span>
        </label>}
      </ActionForm>
      <Link className="btn btn-secondary" href={base}>Not yet</Link>
    </div>
  </OrganizerShell>;
}
