/**
 * Hiding, reporting and leaving, against a real Postgres. Uses its own
 * organization, event and people. Skipped without DATABASE_URL.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { attendees, closePool, events, query } from "@match-maker/db";
import { migrate } from "../../packages/db/src/migrate";
import { processNotification } from "../../packages/db/workers/notification.worker";
import { getContainer } from "../../apps/web/src/composition/container";
import { hidePerson, leaveEvent } from "../../apps/web/src/application/use-cases/participant-safety";
import { requestIntro } from "../../apps/web/src/application/use-cases/request-intro";
import { Intent } from "../../apps/web/src/domain/participant/intent";
import { PostgresIntroRepository } from "../../apps/web/src/infrastructure/postgres/intro.repo";
import { PostgresMatchRepository } from "../../apps/web/src/infrastructure/postgres/match.repo";
import { PostgresParticipantRepository } from "../../apps/web/src/infrastructure/postgres/participant.repo";
import { PostgresSafetyRepository } from "../../apps/web/src/infrastructure/postgres/safety.repo";

const describeDb = process.env.DATABASE_URL ? describe : describe.skip;
const RUN = Date.now().toString(36);
const ORG = `safety-${RUN}`;
const KEYS = ["ann", "bo", "cy", "owner", "keeper"] as const;
const email = (key: string) => `safety-${key}-${RUN}@example.com`;

describeDb("hiding, reporting and leaving", () => {
  const participants = new PostgresParticipantRepository();
  const intros = new PostgresIntroRepository();
  const matches = new PostgresMatchRepository();
  const safety = new PostgresSafetyRepository();
  const limiter = { consume: vi.fn(async () => true) };
  const ids = {} as Record<(typeof KEYS)[number], string>;
  let eventId: string;
  let otherEvent: string;

  const seenBy = async (viewer: string) => (await participants.listCandidates({ eventId, viewerId: viewer })).map((person) => person.attendeeId);

  beforeAll(async () => {
    await migrate();
    await attendees.upsertMany(KEYS.map((key) => ({ name: `Safety ${key}`, email: email(key) })));
    for (const key of KEYS) ids[key] = (await attendees.findByEmail(email(key)))!.id;
    const { rows: [org] } = await query<{ id: string }>(`insert into organizations (name, slug) values ($1, $1) returning id`, [ORG]);
    await query(`insert into organization_members (organization_id, attendee_id, role) values ($1, $2, 'owner')`, [org.id, ids.owner]);
    eventId = (await events.create({ organizationId: org.id, organizerId: ids.owner, name: ORG, slug: ORG })).id;
    otherEvent = (await events.create({ organizationId: org.id, organizerId: ids.owner, name: `${ORG}-2`, slug: `${ORG}-2` })).id;
    await events.setStatus(eventId, "open");
    await events.attachRoster(eventId, [ids.ann, ids.bo, ids.cy]);
    await events.attachRoster(otherEvent, [ids.cy]);
    for (const key of ["ann", "bo", "cy"] as const) {
      await participants.saveProfile({
        eventId, attendeeId: ids[key], designation: "Engineer", domain: "Software", aboutMe: null, mostImpressiveBuild: "Tests", intent: Intent.NETWORKING, interests: ["AI"],
      });
    }
    const intro = await intros.create({ eventId, requesterId: ids.bo, recipientId: ids.ann });
    await intros.respond(eventId, intro.id, ids.ann, "accepted");
    await intros.shareContact(intro.id, ids.ann, "email");
    await matches.save(eventId, ids.bo, [{ participant: (await participants.findProfile(eventId, ids.ann))!, score: 1, scoreBreakdown: {}, mutualInterest: false, reason: null }], "test");
  });

  afterAll(async () => {
    await query(`delete from organizations where slug = $1`, [ORG]);
    await query(`delete from registered_attendees where email like $1`, [`safety-%-${RUN}@example.com`]);
    await closePool();
  });

  it("needs a few words with a report", async () => {
    await expect(hidePerson({ eventId, personId: ids.ann, hiddenId: ids.bo, tellOrganiser: true, message: " " }, { safety, participants, limiter })).rejects.toThrow(/Say what happened/);
    expect(await seenBy(ids.ann)).toContain(ids.bo);
  });

  it("takes two people out of each other's lists, requests and shared details", async () => {
    await hidePerson({ eventId, personId: ids.ann, hiddenId: ids.bo, tellOrganiser: true, message: "He kept following me." }, { safety, participants, limiter });
    for (const [me, other] of [[ids.ann, ids.bo], [ids.bo, ids.ann]]) {
      expect(await seenBy(me)).toEqual([ids.cy]);
      expect(await participants.findCandidatesByIds(eventId, [other, ids.cy], { viewerId: me })).toHaveLength(1);
      expect(await intros.listForParticipant(eventId, me)).toEqual([]);
      expect(await intros.getRevealedContacts(eventId, me)).toEqual([]);
      expect(await matches.listForParticipant(eventId, me)).toEqual([]);
    }
    expect(await seenBy(ids.cy)).toHaveLength(2);
    const { rows } = await query(`select 1 from contact_shares s join intro_requests r on r.id = s.intro_id where r.event_id = $1`, [eventId]);
    expect(rows).toHaveLength(0);
  });

  it("refuses new requests in either direction", async () => {
    await query(`delete from intro_requests where event_id = $1`, [eventId]);
    for (const [from, to] of [[ids.ann, ids.bo], [ids.bo, ids.ann]]) {
      await expect(requestIntro({ eventId, requesterId: from, recipientId: to }, { participants, intros })).rejects.toThrow(/unavailable/);
    }
  });

  it("adds more words to the open report instead of writing to the managers again, and has a daily limit", async () => {
    const again = (message: string) => hidePerson({ eventId, personId: ids.ann, hiddenId: ids.bo, tellOrganiser: true, message }, { safety, participants, limiter });
    await again("And again at lunch.");
    await again("And again at lunch.");
    const [report, ...others] = await safety.reports(eventId, ids.owner);
    expect(others).toEqual([]);
    expect(report.message).toBe("He kept following me.\n\nAnd again at lunch.");
    await query(`update reports set message = 'He kept following me.' where id = $1`, [report.id]);
    limiter.consume.mockResolvedValueOnce(false);
    await expect(again("Once more")).rejects.toThrow(/many reports today/);
  });

  it("tells the event's managers once, and lets them mark it handled", async () => {
    const [report] = await safety.reports(eventId, ids.owner);
    // The organiser is never told who reported.
    expect(JSON.stringify(report)).not.toContain("ann");
    expect(report).toMatchObject({ message: "He kept following me.", reported: { id: ids.bo, removed: false }, handled: false });
    const { rows } = await query<{ recipient_id: string }>(`select recipient_id from notification_outbox where kind = 'report.created' and event_id = $1`, [eventId]);
    expect(rows.map((row) => row.recipient_id)).toEqual([ids.owner]);
    expect(await safety.markHandled(otherEvent, ids.owner, report.id)).toBe(false);
    expect(await safety.markHandled(eventId, ids.owner, report.id)).toBe(true);
    expect(await safety.openReports(eventId, ids.owner)).toBe(0);
  });

  it("never shows a report to the person it is about, and tells the Bridge team when nobody else is left", async () => {
    await events.attachRoster(eventId, [ids.owner]);
    await query(`insert into bridge_keepers (attendee_id) values ($1)`, [ids.keeper]);
    await safety.hide({ eventId, personId: ids.cy, hiddenId: ids.owner, report: "He shouted at me." });
    expect(await safety.reports(eventId, ids.owner)).toHaveLength(1);
    expect(await safety.openReports(eventId, ids.owner)).toBe(0);
    const [about] = (await safety.reports(eventId, ids.keeper)).filter((report) => report.reported.id === ids.owner);
    expect(await safety.markHandled(eventId, ids.owner, about.id)).toBe(false);
    const { rows } = await query<{ recipient_id: string; kind: string }>(`select recipient_id, kind from notification_outbox where subject_id = $1`, [about.id]);
    expect(rows).toContainEqual({ recipient_id: ids.keeper, kind: "report.about_team" });
    expect(rows.map((row) => row.recipient_id)).not.toContain(ids.owner);

    const mail = vi.spyOn(getContainer().notifications, "teamReported").mockResolvedValue(undefined);
    while (await processNotification(about.id)) { /* until its own mail is sent */ }
    expect(mail).toHaveBeenCalledWith(expect.objectContaining({ recipientEmail: email("keeper"), words: "He shouted at me.", link: expect.stringContaining("/keepers/communities/") }));
    mail.mockRestore();
    await query(`delete from reports where id = $1`, [about.id]);
  });

  it("deletes one event's profile and keeps the account that is used elsewhere", async () => {
    const accounts = { erase: vi.fn(async () => {}) };
    expect(await leaveEvent({ eventId, attendeeId: ids.cy }, { safety, accounts })).toEqual({ accountErased: false });
    expect(accounts.erase).not.toHaveBeenCalled();
    expect(await participants.hasEventAccess(eventId, ids.cy)).toBe(false);
    expect(await participants.hasEventAccess(otherEvent, ids.cy)).toBe(true);
  });

  it("keeps an account that someone added elsewhere at the last moment", async () => {
    expect(await attendees.erase(email("cy"), { unlessInUse: true })).toBeNull();
    expect(await attendees.findByEmail(email("cy"))).not.toBeNull();
  });

  it("deletes the whole account with the last event, and does not add the person again from the same list", async () => {
    const accounts = { erase: async (address: string) => { await attendees.erase(address, { unlessInUse: true }); } };
    expect(await leaveEvent({ eventId, attendeeId: ids.ann }, { safety, accounts })).toEqual({ accountErased: true });
    expect(await attendees.findByEmail(email("ann"))).toBeNull();
    expect(await safety.reports(eventId, ids.owner)).toHaveLength(1);
    const row = (key: string) => ({
      name: key, email: email(key), phone: null, about_me: null, designation: null, domain: null, self_description: null, years_of_experience: null, most_impressive_build: null,
    });
    expect(await events.importRoster(eventId, [row("ann"), row("bo")])).toMatchObject({ created: 0, attached: 0, alreadyOnRoster: 1, optedOut: 1 });
    expect(await attendees.findByEmail(email("ann"))).toBeNull();
  });
});
