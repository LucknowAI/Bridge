/**
 * Where people land after signing in from the first page, against a real
 * Postgres. Skipped when DATABASE_URL is unset.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { attendees, closePool, events, keepers, query } from "@match-maker/db";
import { eventChoices, startingPath } from "../../apps/web/src/application/use-cases/choose-event";
import { PostgresEventRepository } from "../../apps/web/src/infrastructure/postgres/event.repo";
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

  const start = async (key: string) => startingPath(await eventChoices(ids[key], { events: new PostgresEventRepository(), keepers }));

  it("asks an organiser who also attends which one they are here for", async () => expect(await start("owner")).toBe("/my-events"));

  it("sends an attendee to their open event, and never to one they were removed from", async () => {
    expect(await start("guest")).toBe(`/e/${ORG}-open`);
    await events.setRevoked(eventIds.open, ids.guest, true);
    expect(await start("guest")).toBe(`/e/${ORG}-closed`);
    await events.setRevoked(eventIds.open, ids.guest, false);
  });

  it("asks someone on two open events, the soonest first", async () => {
    await query(`update events set status = 'open', starts_at = now() + interval '1 day' where id = $1`, [eventIds.closed]);
    await query(`update events set starts_at = now() + interval '2 days' where id = $1`, [eventIds.open]);
    expect(await start("guest")).toBe("/my-events");
    expect((await events.listForAttendee(ids.guest)).map((event) => event.slug)).toEqual([`${ORG}-closed`, `${ORG}-open`]);
  });

  it("has nowhere to send someone on no event", async () => expect(await start("nobody")).toBeNull());

  it("finishes an event a week after it ends, counting again when it is opened again", async () => {
    const status = async () => (await events.findById(eventIds.open))!.status;
    const end = (days: number) => query(`update events set starts_at = now() - interval '30 days', ends_at = now() - make_interval(days => $2) where id = $1`, [eventIds.open, days]);
    await end(6);
    await events.finishPast(7);
    expect(await status()).toBe("open");
    await end(8);
    expect(await events.finishPast(7)).toContain(eventIds.open);
    expect(await status()).toBe("closed");
    await events.setStatus(eventIds.open, "open");
    await events.finishPast(7);
    expect(await status()).toBe("open");
  });
});
