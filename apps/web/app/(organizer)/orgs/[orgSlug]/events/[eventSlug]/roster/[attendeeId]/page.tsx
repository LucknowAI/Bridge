import { notFound } from "next/navigation";
import { CorrectAddressForm } from "@/components/organizer/EventForms";
import OrganizerShell, { BackLink } from "@/components/organizer/OrganizerShell";
import { PersonHeading } from "@/components/participant/PersonCard";
import { ActionForm } from "@/components/ui/form";
import Tag from "@/components/ui/Tag";
import { factsOf, historyOf, STATES, stateOf } from "@/src/application/roster-view";
import { canInvite } from "@/src/domain/participant/invitation";
import { formatWhen } from "@/src/domain/shared/event-schedule";
import { requireOrganizerEvent } from "@/src/lib/auth";
import { correctAddressAction, sendInvitationsAction, setAttendeeAccessAction } from "../../../../../../../actions/organizer.actions";

const DONE: Record<string, string> = {
  invited: "Their invitation is on its way.",
  removed: "Removed. They are signed out of this event and no longer appear to anyone.",
  restored: "They can sign in again.",
};
const ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** One person on the list: where they stand, and what the organiser can do about it. */
export default async function AttendeePage({ params, searchParams }: {
  params: Promise<{ orgSlug: string; eventSlug: string; attendeeId: string }>;
  searchParams: Promise<{ done?: string }>;
}) {
  const { orgSlug, eventSlug, attendeeId } = await params;
  const { done } = await searchParams;
  const { event, container, can } = await requireOrganizerEvent(orgSlug, eventSlug);
  const person = ID.test(attendeeId) ? await container.events.rosterPerson(event.id, { id: attendeeId }) : null;
  if (!person) notFound();
  const state = stateOf(person);
  const first = (person.name ?? "them").split(/\s+/)[0]!;
  const open = event.status === "open";
  const setAccess = (revoked: boolean) => setAttendeeAccessAction.bind(null, orgSlug, eventSlug, person.id, revoked);

  return <OrganizerShell orgSlug={orgSlug} orgName={event.organization_name} eventSlug={eventSlug} active="/roster">
    <BackLink href={`/orgs/${orgSlug}/events/${eventSlug}/roster`}>Attendees</BackLink>
    <PersonHeading name={person.name ?? person.email} designation={person.designation} level="h1" />
    {done && DONE[done] && <p role="status" className="notice">{DONE[done]}</p>}

    <section className="panel">
      <p><Tag tone={STATES[state].tone}>{STATES[state].label}</Tag></p>
      {state === "failed" && <p>{person.invite_error}</p>}
      {(state === "failed" || state === "invited" || state === "not_invited") && open && can("importRoster")
        ? <CorrectAddressForm action={correctAddressAction.bind(null, orgSlug, eventSlug, person.id)} email={person.email} />
        : <>
          <dl className="detail-list"><div><dt>E-mail</dt><dd>{person.email}</dd></div>{person.phone && <div><dt>Phone</dt><dd>{person.phone}</dd></div>}</dl>
          {open && can("invite") && canInvite(factsOf(person)) && <ActionForm action={sendInvitationsAction.bind(null, orgSlug, eventSlug, person.id)} label="Invite" pendingLabel="Sending…" look="secondary" />}
        </>}
    </section>

    {can("manageAccess") && <section className="panel">
      {state === "removed"
        ? <><h2>Let them back in</h2><p className="lede">They can sign in again and appear to others.</p><ActionForm action={setAccess(false)} label={`Let ${first} back in`} pendingLabel="Saving…" look="secondary" /></>
        : <><h2>Remove from this event</h2><p className="lede">They can no longer sign in to this event. You can let them back in.</p><ActionForm action={setAccess(true)} label={`Remove ${first}`} pendingLabel="Removing…" look="danger" /></>}
    </section>}

    <h2 className="section-title">What happened</h2>
    <ul className="rows">{historyOf(person).map(({ what, when }) => <li key={what}><div><p><strong>{what}</strong></p><p className="card-role">{formatWhen(when, event.time_zone)}</p></div></li>)}</ul>
  </OrganizerShell>;
}
