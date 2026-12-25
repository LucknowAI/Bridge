/** Asking to join, deciding, and pausing, against a real Postgres. Skipped without DATABASE_URL. */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { attendees, closePool, communities, events, keepers, query } from "@match-maker/db";
import { migrate } from "../../packages/db/src/migrate";
import { processNotification } from "../../packages/db/workers/notification.worker";
import { approveRequest, declineRequest, inviteCommunity, joinDetails, pauseCommunity, resumeCommunity } from "../../apps/web/src/application/use-cases/keep-bridge";
import type { CommunityMail } from "../../apps/web/src/application/ports/notification";
import { getContainer } from "../../apps/web/src/composition/container";

const describeDb = process.env.DATABASE_URL ? describe : describe.skip;
const RUN = Date.now().toString(36);
const NAME = `Join ${RUN}`;
const email = (key: string) => `join-${key}-${RUN}@example.com`;
const form = (key: string) => ({ person: "Dev Malhotra", email: email(key), name: NAME, city: "Lucknow", website: "linkedin.com/company/riverside", nextEvent: " " });

describeDb("joining and Bridge Keepers", () => {
  let keeperId: string;
  const deps = { keepers };
  const mails: CommunityMail[] = [];
  /** Sends the waiting e-mails about one request or community, and returns the one of this kind. */
  const deliver = async (about: CommunityMail["about"], subjectId: string) => {
    while (await processNotification(subjectId)) { /* until its own mail is sent */ }
    return mails.findLast((mail) => mail.about === about);
  };

  beforeAll(async () => {
    await migrate();
    await attendees.upsertMany([{ name: "Kim Keeper", email: email("keeper") }]);
    keeperId = (await attendees.findByEmail(email("keeper")))!.id;
    await keepers.add(keeperId);
    vi.spyOn(getContainer().notifications, "community").mockImplementation(async (mail) => { mails.push(mail); });
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await query(`delete from join_requests where email like $1`, [`join-%-${RUN}@example.com`]);
    await query(`delete from organizations where name like $1`, [`${NAME}%`]);
    await query(`delete from registered_attendees where email like $1`, [`join-%-${RUN}@example.com`]);
    await closePool();
  });

  it("counts a request only once its address is confirmed, and keeps the latest", async () => {
    const first = await keepers.createRequest(joinDetails(form("dev")));
    expect((await keepers.listRequests()).some((request) => request.id === first)).toBe(false);
    expect(await keepers.confirmRequest(first)).toBe(true);
    expect(await keepers.confirmRequest(first)).toBe(false);
    const second = await keepers.createRequest(joinDetails(form("dev")));
    await keepers.confirmRequest(second);
    expect((await keepers.listRequests()).filter((request) => request.email === email("dev")).map((request) => request.id)).toEqual([second]);
    expect(await deliver("join.received", second)).toMatchObject({ recipientEmail: email("keeper"), words: "Dev Malhotra", link: expect.stringContaining(`/keepers/requests/${second}`) });
  });

  it("reports everything missing together", () => {
    try {
      joinDetails({ person: "", email: "x", name: "", city: "", website: "", nextEvent: "" });
      expect.unreachable();
    } catch (error) {
      expect((error as { errors: Array<{ field: string }> }).errors.map((item) => item.field)).toEqual(["person", "email", "name", "city", "website"]);
    }
  });

  it("approves once, makes the person an owner, and tells them", async () => {
    const request = (await keepers.listRequests()).find((item) => item.email === email("dev"))!;
    const [one, two] = await Promise.allSettled([approveRequest({ requestId: request.id, keeperId }, deps), approveRequest({ requestId: request.id, keeperId }, deps)]);
    expect([one.status, two.status].sort()).toEqual(["fulfilled", "rejected"]);
    const dev = (await attendees.findByEmail(email("dev")))!;
    const [community] = await events.organizationsOf(dev.id);
    expect(community.name).toBe(NAME);
    expect(await deliver("community.ready", (await communities.findBySlug(community.slug))!.id)).toMatchObject({ recipientEmail: email("dev"), link: expect.stringContaining(`/orgs/${community.slug}/events`) });
    await expect(declineRequest({ requestId: request.id, keeperId, reason: "Too late" }, deps)).rejects.toThrow(/decided on this already/);
  });

  it("gives a second community of the same name its own address", async () => {
    const { id } = await inviteCommunity({ keeperId, form: { name: NAME, city: "Delhi", website: "", person: "Tanvi Sethi", email: email("tanvi") } }, deps);
    const [first, second] = await keepers.listCommunities(NAME);
    expect(first.slug).not.toBe(second.slug);
    expect(await keepers.findCommunity(id)).toMatchObject({ waiting: true, events: 0, attendees: 0 });
    expect((await keepers.listCommunities(email("tanvi"))).map((item) => item.id)).toEqual([id]);
    expect(await keepers.listCommunities("%")).toEqual([]);
  });

  it("declines with a reason, which goes to someone without an account", async () => {
    const id = await keepers.createRequest(joinDetails(form("no")));
    await keepers.confirmRequest(id);
    await expect(declineRequest({ requestId: id, keeperId, reason: " " }, deps)).rejects.toThrow(/reason is required/);
    await declineRequest({ requestId: id, keeperId, reason: "Please send a link to a past event." }, deps);
    expect(await deliver("join.declined", id)).toMatchObject({ recipientEmail: email("no"), words: "Please send a link to a past event.", link: expect.stringContaining("/join") });
    expect(await attendees.findByEmail(email("no"))).toBeNull();
  });

  it("pauses only with the right name, tells the owner, and starts again", async () => {
    const community = (await keepers.listCommunities(NAME))[0];
    const full = (await keepers.findCommunity(community.id))!;
    await expect(pauseCommunity({ community: full, keeperId, typedName: "wrong", reason: "Spam" }, deps)).rejects.toThrow(/to go on/);
    await pauseCommunity({ community: full, keeperId, typedName: NAME.toLowerCase(), reason: "Attendees complained." }, deps);
    expect(await communities.findBySlug(community.slug)).toBeNull();
    expect(await deliver("community.paused", community.id)).toMatchObject({ words: "Attendees complained." });
    await resumeCommunity({ communityId: community.id, keeperId }, deps);
    expect(await communities.findBySlug(community.slug)).not.toBeNull();
  });

  it("uses each authenticator code once, and a lost phone starts over", async () => {
    await keepers.offerSecret(keeperId, "sealed-1");
    expect(await keepers.useStep(keeperId, 100)).toBe(true);
    expect(await keepers.useStep(keeperId, 100)).toBe(false);
    expect(await keepers.useStep(keeperId, 99)).toBe(false);
    // A confirmed app is never replaced by opening the set-up page again.
    await keepers.offerSecret(keeperId, "sealed-2");
    expect(await keepers.find(keeperId)).toMatchObject({ secret: "sealed-1" });
    await keepers.reset(keeperId);
    expect(await keepers.find(keeperId)).toMatchObject({ secret: null, confirmed_at: null });
  });
});
