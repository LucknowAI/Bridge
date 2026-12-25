import { createHash } from "node:crypto";
import { query, transaction } from "../client";
import * as outbox from "./outbox";

/**
 * True when neither person hid the other. Every query that shows one
 * attendee to another adds this, with SQL expressions for the event and the two.
 */
export const notHidden = (event: string, one: string, other: string) => `not exists (
  select 1 from hidden_people h where h.event_id = ${event}
     and ((h.person_id = ${one} and h.hidden_id = ${other}) or (h.person_id = ${other} and h.hidden_id = ${one})))`;

export async function areHidden(eventId: string, a: string, b: string): Promise<boolean> {
  const { rows } = await query<{ visible: boolean }>(`select ${notHidden("$1", "$2", "$3")} as visible`, [eventId, a, b]);
  return !rows[0]!.visible;
}

/**
 * Hides two people from each other and ends whatever was between them: open
 * or accepted requests, shared details and location questions. With a
 * message, also reports it to the event's managers.
 */
export async function hide(input: { eventId: string; personId: string; hiddenId: string; report: string | null }): Promise<void> {
  const { eventId, personId, hiddenId } = input;
  await transaction(async (client) => {
    await client.query(`insert into hidden_people (event_id, person_id, hidden_id) values ($1, $2, $3) on conflict do nothing`, [eventId, personId, hiddenId]);
    const { rows: between } = await client.query<{ id: string }>(
      `update intro_requests set status = 'declined', responded_at = coalesce(responded_at, now())
        where event_id = $1 and ((requester_id = $2 and recipient_id = $3) or (requester_id = $3 and recipient_id = $2))
        returning id`,
      [eventId, personId, hiddenId]
    );
    const intros = between.map((row) => row.id);
    await client.query(`delete from contact_shares where intro_id = any($1::uuid[])`, [intros]);
    await client.query(`delete from location_requests where intro_id = any($1::uuid[])`, [intros]);
    await client.query(
      `delete from event_matches where event_id = $1 and ((participant_id = $2 and candidate_id = $3) or (participant_id = $3 and candidate_id = $2))`,
      [eventId, personId, hiddenId]
    );
    if (!input.report) return;
    const { rows: [report] } = await client.query<{ id: string }>(
      `insert into reports (event_id, reporter_id, reported_id, message) values ($1, $2, $3, $4) returning id`, [eventId, personId, hiddenId, input.report]);
    const { rows: managers } = await client.query<{ attendee_id: string }>(
      `select attendee_id from event_organizers where event_id = $1 and role in ('owner', 'admin')
       union select m.attendee_id from organization_members m join events e on e.organization_id = m.organization_id
              where e.id = $1 and m.role in ('owner', 'admin')`,
      [eventId]
    );
    for (const { attendee_id } of managers) {
      await outbox.enqueue({ eventId, recipientId: attendee_id, kind: "report.created", subjectId: report.id, dedupeKey: `report.created:${report.id}:${attendee_id}` }, client);
    }
  });
}

export interface Report {
  id: string;
  message: string;
  created_at: Date;
  handled_at: Date | null;
  reported_id: string;
  reported_name: string | null;
  /** The organiser already removed this person. */
  removed: boolean;
}

/** An event's reports, those still to handle first. Who reported is kept back: it is never shown to the organiser. */
export async function reports(eventId: string): Promise<Report[]> {
  const { rows } = await query<Report>(
    `select r.id, r.message, r.created_at, r.handled_at, r.reported_id, b.name as reported_name,
            coalesce(p.revoked_at is not null, true) as removed
       from reports r
       join registered_attendees b on b.id = r.reported_id
       left join event_participants p on p.event_id = r.event_id and p.attendee_id = r.reported_id
      where r.event_id = $1
      order by r.handled_at is not null, r.created_at desc`,
    [eventId]
  );
  return rows;
}

export async function openReports(eventId: string): Promise<number> {
  const { rows } = await query<{ count: number }>(`select count(*)::int as count from reports where event_id = $1 and handled_at is null`, [eventId]);
  return rows[0]!.count;
}

export async function markHandled(eventId: string, reportId: string): Promise<boolean> {
  const { rowCount } = await query(`update reports set handled_at = now() where event_id = $1 and id = $2 and handled_at is null`, [eventId, reportId]);
  return (rowCount ?? 0) > 0;
}

export const optOutHash = (eventId: string, email: string) => createHash("sha256").update(`${eventId}:${email.trim().toLowerCase()}`).digest("hex");

/**
 * Deletes someone's part in one event: profile, matches, requests and
 * connections. Remembers only a hash of the e-mail, so the same list does not
 * add them again. Returns whether anything else of theirs is left on Bridge.
 */
export async function leaveEvent(eventId: string, attendeeId: string): Promise<{ email: string; elsewhere: boolean } | null> {
  return transaction(async (client) => {
    const { rows: [person] } = await client.query<{ email: string }>(
      `select a.email from event_participants p join registered_attendees a on a.id = p.attendee_id
        where p.event_id = $1 and p.attendee_id = $2 for update of p`, [eventId, attendeeId]);
    if (!person) return null;
    await client.query(`insert into event_opt_outs (event_id, email_hash) values ($1, $2) on conflict do nothing`, [eventId, optOutHash(eventId, person.email)]);
    await client.query(`delete from matching_jobs where event_id = $1 and participant_id = $2`, [eventId, attendeeId]);
    await client.query(`delete from pair_explanations where event_id = $1 and (viewer_id = $2 or candidate_id = $2)`, [eventId, attendeeId]);
    await client.query(`delete from rerank_orders where event_id = $1 and (viewer_id = $2 or $2::uuid = any(candidate_ids))`, [eventId, attendeeId]);
    await client.query(`delete from notification_outbox where event_id = $1 and recipient_id = $2 and status = 'pending'`, [eventId, attendeeId]);
    await client.query(`delete from event_participants where event_id = $1 and attendee_id = $2`, [eventId, attendeeId]);
    const { rows: [rest] } = await client.query<{ elsewhere: boolean }>(
      `select exists (select 1 from event_participants where attendee_id = $1)
           or exists (select 1 from event_organizers where attendee_id = $1)
           or exists (select 1 from organization_members where attendee_id = $1)
           or exists (select 1 from bridge_keepers where attendee_id = $1) as elsewhere`, [attendeeId]);
    return { email: person.email, elsewhere: rest!.elsewhere };
  });
}
