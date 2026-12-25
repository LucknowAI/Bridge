import Link from "next/link";
import OrganizerShell from "@/components/organizer/OrganizerShell";
import { importEventRosterAction, sendInvitationsAction, setAttendeeAccessAction } from "../../../../../../actions/organizer.actions";
import { requireOrganizerEvent } from "@/src/lib/auth";
import { RosterUploadForm } from "@/components/organizer/EventForms";
import { ActionForm } from "@/components/ui/form";
import { canInvite, invitationState, type InvitationState } from "@/src/domain/participant/invitation";

const STATE_LABELS: Record<InvitationState, string> = {
  not_invited: "Not invited",
  invited: "Invited",
  failed: "Invitation failed",
  claimed: "Signed in",
  complete: "Profile complete",
  removed: "Access removed",
};

const date = (value: unknown) => value instanceof Date ? value : value ? new Date(String(value)) : null;
const when = (value: Date | null) => value ? value.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }) : "";

export default async function RosterPage({ params, searchParams }: {
  params: Promise<{ orgSlug: string; eventSlug: string }>;
  searchParams: Promise<{
    q?: string; show?: string; imported?: string; skipped?: string; unconfirmed?: string; already?: string; kept?: string; phones?: string; left?: string;
    invited?: string; failed?: string; access?: string;
  }>;
}) {
  const { orgSlug, eventSlug } = await params;
  const query = await searchParams;
  const { event, container, can } = await requireOrganizerEvent(orgSlug, eventSlug);
  const roster = (await container.events.roster(event.id)).map((person) => {
    const facts = {
      revokedAt: date(person.revoked_at), profileUpdatedAt: date(person.profile_updated_at), claimedAt: date(person.claimed_at),
      invitedAt: date(person.invited_at), inviteError: person.invite_error ? String(person.invite_error) : null,
    };
    return { person, facts, state: invitationState(facts) };
  });
  const counts = roster.reduce<Record<string, number>>((all, row) => ({ ...all, [row.state]: (all[row.state] ?? 0) + 1 }), {});
  const pending = (counts.not_invited ?? 0);
  const needle = (query.q ?? "").trim().toLowerCase();
  const shown = roster.filter(({ person, state }) => (!query.show || state === query.show)
    && (!needle || [person.name, person.email, person.designation].some((value) => String(value ?? "").toLowerCase().includes(needle))));
  const base = `/orgs/${orgSlug}/events/${eventSlug}`;
  return <OrganizerShell orgSlug={orgSlug} orgName={event.organization_name} eventSlug={eventSlug} active="/roster">
    <h1>Attendees</h1>
    <p className="lede">{roster.length} {roster.length === 1 ? "person" : "people"} on the list. Only they can sign in, at <a href={`/e/${eventSlug}`}>the event page</a>.</p>
    {query.imported && <p role="status" className="notice">
      Added {query.imported} attendee(s) to this event.
      {Number(query.already) > 0 && ` ${query.already} were already on the list.`}
      {Number(query.unconfirmed) > 0 && ` Left out ${query.unconfirmed} who are not confirmed (waiting or cancelled).`}
      {Number(query.skipped) > 0 && ` Skipped ${query.skipped} row(s) with a missing, invalid or repeated e-mail.`}
      {Number(query.kept) > 0 && ` Kept the existing name, phone or details of ${query.kept} people already registered (they can update their own profile).`}
      {Number(query.left) > 0 && ` Left out ${query.left} who left this event and had their details deleted.`}
      {Number(query.phones) > 0 && ` ${query.phones} people were added without their phone, because someone else has the same number.`}
    </p>}
    {query.invited && <p role="status" className={Number(query.failed) > 0 ? "form-alert" : "notice"}>
      Sent {query.invited} invitation(s).{Number(query.failed) > 0 && ` ${query.failed} could not be delivered; the reason is beside each person.`}
    </p>}
    {query.access && <p role="status" className="notice">
      {query.access === "removed" ? "Removed. They are signed out of this event and no longer appear to anyone." : "They can sign in again."}
    </p>}

    {can("importRoster") && <section className="panel">
      <h2>Add people</h2>
      <RosterUploadForm action={importEventRosterAction.bind(null, orgSlug, eventSlug)} />
    </section>}
    {pending > 0 && can("invite") && <section className="panel" id="invite">
      <h2>Invite by e-mail</h2>
      <p className="lede">{pending} {pending === 1 ? "person has" : "people have"} not been invited yet.</p>
      <ActionForm action={sendInvitationsAction.bind(null, orgSlug, eventSlug, null)} label={`Send ${pending} invitation${pending === 1 ? "" : "s"}`} pendingLabel="Sending invitations…">
        <label className="switch" style={{ flexBasis: "100%" }}><input type="checkbox" required /><span>Yes, e-mail {pending === 1 ? "this person" : `all ${pending} people`} now</span></label>
      </ActionForm>
    </section>}

    {!roster.length ? <p className="empty-state">Nobody yet. Upload your list above to get started.</p> : <>
      <form className="search-row" style={{ marginTop: 28 }} role="search">
        <div className="field"><label htmlFor="roster-q">Find someone</label><input id="roster-q" type="search" name="q" defaultValue={query.q} placeholder="Name, e-mail or role" /></div>
        <div className="field"><label htmlFor="roster-show">Show</label><select id="roster-show" name="show" defaultValue={query.show ?? ""}>
          <option value="">Everyone ({roster.length})</option>
          {(Object.keys(STATE_LABELS) as InvitationState[]).filter((state) => counts[state]).map((state) => <option key={state} value={state}>{STATE_LABELS[state]} ({counts[state]})</option>)}
        </select></div>
        <button className="btn btn-secondary" style={{ alignSelf: "end" }}>Show</button>
      </form>
      {!shown.length && <p className="empty-state">Nobody fits. <Link href={`${base}/roster`}>Show everyone</Link></p>}
      {shown.length > 0 && <ul className="rows">{shown.map(({ person, facts, state }) => {
        const id = String(person.id);
        const detail = state === "failed" ? facts.inviteError
          : state === "removed" ? `since ${when(facts.revokedAt)}`
          : state === "claimed" || state === "complete" ? `signed in ${when(date(person.claimed_at))}`
          : state === "invited" ? `${when(facts.invitedAt)}${Number(person.invite_count) > 1 ? `, sent ${person.invite_count} times` : ""}`
          : "";
        return <li key={id} className="row-person">
          <div><p><strong>{String(person.name ?? "No name")}</strong></p>
            <p className="card-role">{String(person.designation ?? "")}</p>
            <p className="card-role">{[person.email, person.phone].filter(Boolean).join(" · ")}</p></div>
          <div><span className="tag">{STATE_LABELS[state]}</span>{detail && <p className="card-role" style={{ marginTop: 4, fontSize: 14 }}>{detail}</p>}</div>
          <div className="button-row">
            {can("invite") && canInvite(facts) && state !== "not_invited" && <ActionForm action={sendInvitationsAction.bind(null, orgSlug, eventSlug, id)}
              label="Invite again" pendingLabel="Sending…" look="secondary" />}
            {!can("manageAccess") ? null : state === "removed"
              ? <ActionForm action={setAttendeeAccessAction.bind(null, orgSlug, eventSlug, id, false)} label="Let back in" pendingLabel="Restoring…" look="secondary" />
              : <ActionForm action={setAttendeeAccessAction.bind(null, orgSlug, eventSlug, id, true)} label="Remove" pendingLabel="Removing…" look="secondary" />}
          </div>
        </li>;
      })}</ul>}
    </>}
  </OrganizerShell>;
}
