/** Teams and pausing, against a real Postgres, with its own community. Skipped without DATABASE_URL. */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { attendees, closePool, communities, events, query } from "@match-maker/db";
import { migrate } from "../../packages/db/src/migrate";
import { processNotification } from "../../packages/db/workers/notification.worker";
import { getContainer } from "../../apps/web/src/composition/container";

const describeDb = process.env.DATABASE_URL ? describe : describe.skip;
const RUN = Date.now().toString(36);
const ORG = `team-${RUN}`;
const email = (key: string) => `team-${key}-${RUN}@example.com`;

describeDb("community team", () => {
  let communityId: string;
  let eventId: string;
  let owner: string;
  let helper: string;

  beforeAll(async () => {
    await migrate();
    await attendees.upsertMany([{ name: "Team Owner", email: email("owner") }]);
    owner = (await attendees.findByEmail(email("owner")))!.id;
    communityId = (await query<{ id: string }>(`insert into organizations (name, slug) values ($1, $1) returning id`, [ORG])).rows[0].id;
    await query(`insert into organization_members (organization_id, attendee_id, role) values ($1, $2, 'owner')`, [communityId, owner]);
    eventId = (await events.create({ organizationId: communityId, organizerId: owner, name: ORG, slug: ORG })).id;
  });

  afterAll(async () => {
    await query(`delete from organizations where slug = $1`, [ORG]);
    await query(`delete from notification_outbox where subject_id = $1`, [communityId]);
    await query(`delete from registered_attendees where email like $1`, [`team-%-${RUN}@example.com`]);
    await closePool();
  });

  it("adds someone Bridge does not know yet, once, and they can run events", async () => {
    const add = () => communities.addMember({ communityId, email: email("helper"), role: "organizer", invitedBy: owner });
    expect(await add()).toBe(true);
    expect(await add()).toBe(false);
    helper = (await attendees.findByEmail(email("helper")))!.id;
    expect(await communities.member(communityId, helper)).toMatchObject({ role: "organizer", joined: false });
    expect((await events.listForOrganization(ORG, helper)).map((event) => event.slug)).toEqual([ORG]);
    expect(await communities.inviteAgain(communityId, helper, 10)).toBe(false);
    expect(await communities.inviteAgain(communityId, helper, 0)).toBe(true);
  });

  it("e-mails them, and knows when they have come", async () => {
    const invite = vi.spyOn(getContainer().notifications, "community").mockResolvedValue(undefined);
    while (await processNotification(communityId)) { /* until its own mail is sent */ }
    expect(invite).toHaveBeenCalledWith(expect.objectContaining({ about: "team.invited", recipientEmail: email("helper"), communityName: ORG, link: expect.stringContaining(`/orgs/${ORG}/events`) }));
    invite.mockRestore();
    await query(`update registered_attendees set name = 'Known Elsewhere', last_signed_in_at = now() where id = $1`, [helper]);
    // What another community knows about them stays there until they come here.
    expect(await communities.member(communityId, helper)).toMatchObject({ name: null, joined: false });
    await communities.markJoined(communityId, helper);
    expect(await communities.member(communityId, helper)).toMatchObject({ name: "Known Elsewhere", joined: true });
  });

  it("keeps one owner when two remove each other at the same moment", async () => {
    await communities.markJoined(communityId, owner);
    expect(await communities.setRole(communityId, helper, "owner")).toBe(true);
    const removed = await Promise.all([communities.removeMember(communityId, helper), communities.removeMember(communityId, owner)]);
    expect(removed.filter(Boolean)).toHaveLength(1);
    const left = await communities.team(communityId);
    expect(left).toMatchObject([{ role: "owner" }]);
    expect(await communities.setRole(communityId, left[0].id, "admin")).toBe(false);
    await query(`insert into organization_members (organization_id, attendee_id, role) values ($1, $2, 'owner'), ($1, $3, 'organizer')
                 on conflict (organization_id, attendee_id) do update set role = excluded.role`, [communityId, owner, helper]);
  });

  it("closes every door when someone is taken off the team", async () => {
    await query(`insert into event_organizers (event_id, attendee_id, role) values ($1, $2, 'owner')`, [eventId, helper]);
    expect(await communities.removeMember(communityId, helper)).toBe(true);
    expect(await events.isOrganizer(eventId, helper)).toBe(false);
    expect(await events.organizationsOf(helper)).toEqual([]);
  });

  it("makes a paused community unavailable to its team and its attendees, and brings it back", async () => {
    await events.attachRoster(eventId, [helper]);
    await query(`update organizations set paused_at = now() where id = $1`, [communityId]);
    expect(await communities.findBySlug(ORG)).toBeNull();
    expect(await events.findByEventSlug(ORG)).toBeNull();
    expect(await events.findBySlug(ORG, ORG)).toBeNull();
    expect(await events.organizationsOf(owner)).toEqual([]);
    expect(await events.listForOrganization(ORG, owner)).toEqual([]);
    expect(await events.listForAttendee(helper)).toEqual([]);
    expect(await events.basics(eventId)).toBeNull();
    await query(`update organizations set paused_at = null where id = $1`, [communityId]);
    expect(await events.listForAttendee(helper)).toHaveLength(1);
  });
});
