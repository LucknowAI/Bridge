/**
 * Invitation lifecycle against a real Postgres: who gets invited, claims,
 * and what removing access takes away. Uses its own organization, event and
 * attendees. Skipped when DATABASE_URL is unset.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { query, closePool, attendees, events } from "@match-maker/db";
import { getContainer } from "../../apps/web/src/composition/container";
import { processNotification } from "../../packages/db/workers/notification.worker";
import { migrate } from "../../packages/db/src/migrate";
import { PostgresParticipantRepository } from "../../apps/web/src/infrastructure/postgres/participant.repo";

const describeDb = process.env.DATABASE_URL ? describe : describe.skip;
const ORG = "integration-invitations";
const KEYS = ["new", "invited", "claimed", "removed", "viewer"] as const;
const emailOf = (key: string) => `invite-${key}@example.com`;

describeDb("invitation lifecycle", () => {
  const participants = new PostgresParticipantRepository();
  let eventId: string;
  let ids: Record<string, string>;

  beforeAll(async () => {
    await migrate();
    await attendees.upsertMany(KEYS.map((key) => ({ name: `Invite ${key}`, email: emailOf(key) })));
    const found = await attendees.findIdsByEmails(KEYS.map(emailOf));
    ids = Object.fromEntries(KEYS.map((key) => [key, found.find((row) => row.email === emailOf(key))!.id]));
    const { rows: [org] } = await query<{ id: string }>(
      `insert into organizations (name, slug) values ('Invitations', $1)
       on conflict (slug) do update set name = excluded.name returning id`, [ORG]);
    const { rows: [event] } = await query<{ id: string }>(
      `insert into events (organization_id, name, slug, status) values ($1, $2, $2, 'open')
       on conflict (organization_id, slug) do update set status = 'open' returning id`, [org.id, ORG]);
    eventId = event.id;
    await query(`delete from event_participants where event_id = $1`, [eventId]);
    await events.attachRoster(eventId, Object.values(ids));
    await query(
      `update event_participants set profile_updated_at = now(), designation = 'Engineer', domain = 'AI', about_me = 'Builds things'
        where event_id = $1 and attendee_id = any($2::uuid[])`, [eventId, [ids.removed, ids.viewer]]);
    await query(`update event_participants set invited_at = now() - interval '2 minutes', invite_count = 1 where event_id = $1 and attendee_id = $2`, [eventId, ids.invited]);
    await events.markClaimed(eventId, ids.claimed);
    await events.setRevoked(eventId, ids.removed, true);
  });

  afterAll(async () => {
    await query(`delete from organizations where slug = $1`, [ORG]);
    await query(`delete from registered_attendees where email = any($1::text[])`, [KEYS.map(emailOf)]);
    await closePool();
  });

  const person = (key: string) => events.rosterPerson(eventId, { id: ids[key] });
  const mail = async (kind: string) => (await query<{ recipient_id: string }>(
    `select recipient_id from notification_outbox where event_id = $1 and kind = $2 order by id`, [eventId, kind])).rows.map((row) => row.recipient_id);

  it("queues an invitation once for people never invited, never signed in and not removed", async () => {
    // "viewer" has a profile but never signed in to this event; that still counts as not invited.
    expect(await events.queueInvitations(eventId, null, 10)).toBe(2);
    expect((await mail("invitation")).sort()).toEqual([ids.new, ids.viewer].sort());
    expect(await events.queueInvitations(eventId, null, 10)).toBe(0);
    expect((await person("new"))!.invite_queued_at).not.toBeNull();
  });

  it("does not invite the same person twice within the waiting time, unless it failed", async () => {
    expect(await events.queueInvitations(eventId, ids.invited, 10)).toBe(0);
    expect(await events.queueInvitations(eventId, ids.invited, 1)).toBe(1);
    expect(await events.queueInvitations(eventId, ids.claimed, 0)).toBe(0);
    await events.recordInvitation(eventId, ids.new, "Resend rejected the address");
    expect(await person("new")).toMatchObject({ invited_at: null, invite_count: 0, invite_error: "Resend rejected the address" });
    await query(`update notification_outbox set dedupe_key = dedupe_key || ':old' where event_id = $1`, [eventId]);
    expect(await events.queueInvitations(eventId, ids.new, 10)).toBe(1);
  });

  it("delivers an invitation and notes that it went out, or why it did not", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    const invitation = vi.spyOn(getContainer().notifications, "invitation").mockImplementation(async ({ email }) => {
      if (email === emailOf("new")) throw new Error("No such mailbox");
    });
    while (await processNotification(eventId)) { /* until the queue is empty */ }
    expect(invitation).toHaveBeenCalledWith(expect.objectContaining({ email: emailOf("invited"), eventUrl: expect.stringContaining(`/e/${ORG}`) }));
    expect(await person("invited")).toMatchObject({ invite_count: 2, invite_error: null });
    expect(await person("new")).toMatchObject({ invite_count: 0, invite_error: "No such mailbox" });
    vi.restoreAllMocks();
  });

  it("reminds people who know about it and are not ready, at most once a day", async () => {
    await query(`update event_participants set invited_at = now() - interval '2 hours' where event_id = $1 and attendee_id = $2`, [eventId, ids.invited]);
    await query(`update event_participants set claimed_at = now() - interval '2 hours' where event_id = $1 and attendee_id = $2`, [eventId, ids.claimed]);
    expect(await events.countToRemind(eventId, 24)).toBe(2);
    expect(await events.queueReminders(eventId, 24)).toBe(2);
    expect((await mail("reminder")).sort()).toEqual([ids.claimed, ids.invited].sort());
    expect(await events.queueReminders(eventId, 24)).toBe(0);
  });

  it("corrects the address of someone who never signed in, and never an account in use", async () => {
    const right = emailOf("right");
    expect(await events.correctEmail(eventId, ids.claimed, right)).toBe("signed in");
    expect(await events.correctEmail(eventId, ids.new, emailOf("viewer"))).toBe("on the list");
    const moved = await events.correctEmail(eventId, ids.new, right);
    const id = (moved as { id: string }).id;
    expect(await events.rosterPerson(eventId, { id })).toMatchObject({ email: right, name: "Invite new", invite_error: null });
    expect(await attendees.findByEmail(emailOf("new"))).toBeNull();
    await attendees.erase(right);
  });

  it("takes only the name from an account that is used elsewhere, and never deletes a Bridge Keeper", async () => {
    const people = { shared: emailOf("shared"), keeper: emailOf("keeper") };
    await attendees.upsertMany(Object.values(people).map((address) => ({ name: "Known Person", email: address })));
    const idOf = async (address: string) => (await attendees.findByEmail(address))!.id;
    const [shared, keeper] = [await idOf(people.shared), await idOf(people.keeper)];
    await query(`update registered_attendees set about_me = 'From another list', linkedin_url = 'https://www.linkedin.com/in/known', last_signed_in_at = case when id = $1 then now() end where id = any($2::uuid[])`, [shared, [shared, keeper]]);
    await query(`insert into bridge_keepers (attendee_id) values ($1)`, [keeper]);
    await events.attachRoster(eventId, [shared, keeper]);
    for (const [key, id] of [["shared", shared], ["keeper", keeper]] as const) {
      const mine = emailOf(`mine-${key}`);
      const moved = await events.correctEmail(eventId, id, mine) as { id: string };
      const { rows: [copy] } = await query(`select name, about_me, linkedin_url, phone from registered_attendees where id = $1`, [moved.id]);
      expect(copy).toEqual({ name: "Known Person", about_me: null, linkedin_url: null, phone: null });
      expect((await query(`select 1 from registered_attendees where id = $1`, [id])).rowCount).toBe(1);
      await attendees.erase(mine);
    }
    expect((await query(`select 1 from bridge_keepers where attendee_id = $1`, [keeper])).rowCount).toBe(1);
    for (const address of Object.values(people)) await attendees.erase(address);
  });

  it("lets people be invited later when the event closed before their invitation went out", async () => {
    await attendees.upsertMany([{ name: "Late", email: emailOf("late") }]);
    const late = (await attendees.findByEmail(emailOf("late")))!.id;
    await events.attachRoster(eventId, [late]);
    expect(await events.queueInvitations(eventId, late, 10)).toBe(1);
    await query(`update events set status = 'closed' where id = $1`, [eventId]);
    while (await processNotification(eventId)) { /* until the queue is empty */ }
    await query(`update events set status = 'open' where id = $1`, [eventId]);
    expect(await events.rosterPerson(eventId, { id: late })).toMatchObject({ invite_queued_at: null, invited_at: null });
    await query(`update notification_outbox set dedupe_key = dedupe_key || ':late' where event_id = $1 and recipient_id = $2`, [eventId, late]);
    expect(await events.queueInvitations(eventId, late, 10)).toBe(1);
    await attendees.erase(emailOf("late"));
  });

  it("keeps the first claim time", async () => {
    const before = (await events.roster(eventId)).find((row) => row.id === ids.claimed)!.claimed_at;
    await events.markClaimed(eventId, ids.claimed);
    expect((await events.roster(eventId)).find((row) => row.id === ids.claimed)!.claimed_at).toEqual(before);
  });

  it("removes every kind of access from a revoked attendee", async () => {
    expect(await events.isParticipant(eventId, ids.removed)).toBe(false);
    expect(await participants.hasEventAccess(eventId, ids.removed)).toBe(false);
    expect(await events.participantIds(eventId)).not.toContain(ids.removed);
    expect(await events.rosterState(eventId, ids.removed)).toBe("revoked");
    const candidates = await participants.findCandidatesByIds(eventId, [ids.removed, ids.viewer], { viewerId: ids.claimed });
    expect(candidates.map((candidate) => candidate.attendeeId)).toEqual([ids.viewer]);
  });

  it("restores access explicitly, and re-importing does not do it silently", async () => {
    await events.attachRoster(eventId, [ids.removed]);
    expect(await events.rosterState(eventId, ids.removed)).toBe("revoked");
    await events.setRevoked(eventId, ids.removed, false);
    expect(await participants.hasEventAccess(eventId, ids.removed)).toBe(true);
  });
});
