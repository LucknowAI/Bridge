/**
 * Where people land after signing in from the first page, against a real
 * Postgres. Skipped when DATABASE_URL is unset.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { attendees, closePool, events, query } from "@match-maker/db";
import { migrate } from "../../packages/db/src/migrate";

const describeDb = process.env.DATABASE_URL ? describe : describe.skip;
const RUN = Date.now().toString(36);
const ORG = `start-${RUN}`;
const email = (key: string) => `start-${key}-${RUN}@example.com`;

describeDb("starting point", () => {
  const ids: Record<string, string> = {};
  const eventIds: Record<string, string> = {};

  beforeAll(async () => {
    await migrate();
    await attendees.upsertMany(["owner", "guest", "nobody"].map((key) => ({ name: key, email: email(key), phone: null })));
    for (const key of ["owner", "guest", "nobody"]) ids[key] = (await attendees.findByEmail(email(key)))!.id;
    const { rows: [org] } = await query<{ id: string }>(`insert into organizations (name, slug) values ($1, $1) returning id`, [ORG]);
    await query(`insert into organization_members (organization_id, attendee_id, role) values ($1, $2, 'owner')`, [org.id, ids.owner]);
    for (const status of ["open", "closed"]) {
      eventIds[status] = (await query<{ id: string }>(`insert into events (organization_id, name, slug, status) values ($1, $2, $2, $3) returning id`,
        [org.id, `${ORG}-${status}`, status])).rows[0].id;
      await events.attachRoster(eventIds[status], [ids.owner, ids.guest]);
    }
  });

  afterAll(async () => {
    await query(`delete from organizations where slug = $1`, [ORG]);
    await query(`delete from registered_attendees where email like $1`, [`start-%-${RUN}@example.com`]);
    await closePool();
  });

  it("sends an organizer to their events, even when they also attend", async () => {
    expect(await events.startingPoint(ids.owner)).toEqual({ organizationSlug: ORG });
  });

  it("sends an attendee to an open event before a newer closed one, and never to one they were removed from", async () => {
    expect(await events.startingPoint(ids.guest)).toEqual({ eventSlug: `${ORG}-open` });
    await events.setRevoked(eventIds.open, ids.guest, true);
    expect(await events.startingPoint(ids.guest)).toEqual({ eventSlug: `${ORG}-closed` });
  });

  it("has nowhere to send someone on no event", async () => expect(await events.startingPoint(ids.nobody)).toBeNull());
});
