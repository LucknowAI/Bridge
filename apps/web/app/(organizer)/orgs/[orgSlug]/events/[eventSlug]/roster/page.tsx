import Link from "next/link";
import OrganizerShell from "@/components/organizer/OrganizerShell";
import { AddPersonForm } from "@/components/organizer/EventForms";
import { ActionForm } from "@/components/ui/form";
import Tag from "@/components/ui/Tag";
import { STATES, stateOf } from "@/src/application/roster-view";
import { REMIND_EVERY_HOURS, type InvitationState } from "@/src/domain/participant/invitation";
import { requireOrganizerEvent } from "@/src/lib/auth";
import { addAttendeeAction, remindAttendeesAction, sendInvitationsAction } from "../../../../../../actions/organizer.actions";

type Notices = Partial<Record<"imported" | "skipped" | "unconfirmed" | "already" | "kept" | "phones" | "left" | "invited" | "reminded" | "added", string>>;

export default async function RosterPage({ params, searchParams }: {
  params: Promise<{ orgSlug: string; eventSlug: string }>;
  searchParams: Promise<Notices & { q?: string; show?: string }>;
}) {
  const { orgSlug, eventSlug } = await params;
  const query = await searchParams;
  const { event, container, can } = await requireOrganizerEvent(orgSlug, eventSlug);
  const [people, toRemind] = await Promise.all([
    container.events.roster(event.id),
    event.status === "open" ? container.events.countToRemind(event.id, REMIND_EVERY_HOURS) : 0,
  ]);
  const roster = people.map((person) => ({ person, state: stateOf(person) }));
  const counts = roster.reduce<Partial<Record<InvitationState, number>>>((all, { state }) => ({ ...all, [state]: (all[state] ?? 0) + 1 }), {});
  const toInvite = event.status === "open" ? counts.not_invited ?? 0 : 0;
  const needle = (query.q ?? "").trim().toLowerCase();
  const shown = roster.filter(({ person, state }) => (!query.show || state === query.show)
    && (!needle || [person.name, person.email, person.designation].some((value) => value?.toLowerCase().includes(needle))));
  const base = `/orgs/${orgSlug}/events/${eventSlug}/roster`;

  return <OrganizerShell orgSlug={orgSlug} orgName={event.organization_name} eventSlug={eventSlug} active="/roster">
    <h1>Attendees</h1>
    <p className="lede">{roster.length} {roster.length === 1 ? "person" : "people"}. Only they can sign in.</p>
    <Notice query={query} />

    {can("importRoster") && <div className="two-panels">
      <section className="panel">
        <h2>Add your list</h2>
        <p className="lede">From any registration tool. It only needs an e-mail column.</p>
        <p><Link className="btn" href={`${base}/add`}>Choose a file</Link></p>
      </section>
      <section className="panel">
        <h2>Add one person</h2>
        <AddPersonForm action={addAttendeeAction.bind(null, orgSlug, eventSlug)} invites={event.status === "open"} />
      </section>
    </div>}

    {can("invite") && (toInvite > 0 || toRemind > 0) && <section className="panel" id="invite">
      <h2>E-mail them</h2>
      <div className="mail-choices">
        {toInvite > 0 && <SendForm count={toInvite} what="not invited yet" label={`Invite ${toInvite}`} action={sendInvitationsAction.bind(null, orgSlug, eventSlug, null)} />}
        {toRemind > 0 && <SendForm count={toRemind} what="not ready yet" label={`Remind ${toRemind}`} action={remindAttendeesAction.bind(null, orgSlug, eventSlug)} />}
      </div>
    </section>}

    {!roster.length ? <p className="empty-state">Nobody yet. Add your list to get started.</p> : <>
      <form className="search-row" style={{ marginTop: 28 }} role="search">
        <div className="field"><label htmlFor="roster-q">Find someone</label><input id="roster-q" type="search" name="q" defaultValue={query.q} placeholder="Name, e-mail or role" /></div>
        <div className="field"><label htmlFor="roster-show">Show</label><select id="roster-show" name="show" defaultValue={query.show ?? ""}>
          <option value="">Everyone ({roster.length})</option>
          {(Object.keys(STATES) as InvitationState[]).filter((state) => counts[state]).map((state) => <option key={state} value={state}>{STATES[state].label} ({counts[state]})</option>)}
        </select></div>
        <button className="btn btn-secondary" style={{ alignSelf: "end" }}>Show</button>
      </form>
      {!shown.length && <p className="empty-state">Nobody fits. <Link href={base}>Show everyone</Link></p>}
      {shown.length > 0 && <ul className="rows">{shown.map(({ person, state }) => <li key={person.id} className="row-person">
        <div><p><strong>{person.name ?? "No name"}</strong></p>{person.designation && <p className="card-role">{person.designation}</p>}<p className="card-role">{person.email}</p></div>
        <div className="row-end"><Tag tone={STATES[state].tone}>{STATES[state].label}</Tag>
          <Link className="btn btn-secondary" href={`${base}/${person.id}`}>Open<span className="visually-hidden"> {person.name ?? person.email}</span></Link></div>
      </li>)}</ul>}
    </>}
  </OrganizerShell>;
}

/** Nobody is e-mailed by accident: a tick, then the button. */
function SendForm({ count, what, label, action }: { count: number; what: string; label: string; action: Parameters<typeof ActionForm>[0]["action"] }) {
  return <ActionForm action={action} label={label} pendingLabel="Sending…" look="secondary">
    <label className="switch"><input type="checkbox" required /><span>{count} {what}<small>Yes, e-mail {count === 1 ? "this person" : `these ${count} people`} now</small></span></label>
  </ActionForm>;
}

function Notice({ query }: { query: Notices }) {
  const more = (value: string | undefined, text: (count: string) => string) => Number(value) > 0 ? ` ${text(value!)}` : "";
  const text = query.imported !== undefined ? `Added ${query.imported} ${query.imported === "1" ? "person" : "people"}.`
      + more(query.already, (count) => `${count} were already on the list.`)
      + more(query.unconfirmed, (count) => `Left out ${count} who are not coming.`)
      + more(query.skipped, (count) => `Skipped ${count} ${count === "1" ? "row" : "rows"} with a missing, wrong or repeated e-mail.`)
      + more(query.kept, (count) => `Kept the existing details of ${count} people Bridge already knew.`)
      + more(query.left, (count) => `Left out ${count} who left this event and had their details deleted.`)
      + more(query.phones, (count) => `${count} were added without their phone, because someone else has the same number.`)
    : query.invited !== undefined ? `Sending ${query.invited} ${query.invited === "1" ? "invitation" : "invitations"}. If an address is refused, you see it here.`
    : query.reminded !== undefined ? `Sending ${query.reminded} ${query.reminded === "1" ? "reminder" : "reminders"}.`
    : query.added ? `Added.${query.added === "invited" ? " Their invitation is on its way." : " They are invited when you open the event."}`
    : null;
  return text && <p role="status" className="notice">{text}</p>;
}
