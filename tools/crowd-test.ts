/**
 * A crowd at an event: everyone signs in from one Wi-Fi address, reads their
 * people, searches and looks at their connections. Says how long each took
 * and fails when it was too slow or anything went wrong.
 *
 *   npm run crowd                                 500 people, a tap every 5 to 25 seconds
 *   npm run crowd -- --people 200 --pace 1        fewer people who never pause
 *
 * Run it against a copy on this machine: the app and a worker, built and
 * started with TEST_LOGIN_CODE and TRUSTED_PROXY_HOPS=1. It makes its own
 * community "crowd-test" with made-up people and removes it at the end.
 */
import "dotenv/config";
import http from "node:http";
import { parseArgs } from "node:util";
import { attendees, closePool, events, query } from "@match-maker/db";
import { Intent } from "../apps/web/src/domain/participant/intent";
import { FIELD_CHOICES, INTEREST_CHOICES } from "../apps/web/src/domain/participant/profile-questions";
import { PostgresParticipantRepository } from "../apps/web/src/infrastructure/postgres/participant.repo";

const { values: options } = parseArgs({ options: {
  people: { type: "string", default: "500" }, pace: { type: "string", default: "5" }, arrive: { type: "string", default: "120" }, url: { type: "string", default: process.env.APP_BASE_URL ?? "http://localhost:3000" },
} });
const PEOPLE = Number(options.people);
const PACE = Number(options.pace);
const ARRIVE_MS = Number(options.arrive) * 1000;
const SLUG = "crowd-test";
/** What still feels quick on a phone in a noisy room, for 95 of 100 taps, and what nobody should ever see. */
const LIMIT = { usualMs: 1_000, worstMs: 5_000 };

const email = (i: number) => `crowd${i}@example.com`;
const pick = <T,>(list: readonly T[], i: number) => list[i % list.length]!;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const SEARCHES = ["founder in health", "someone hiring", "designer who likes climate", "data engineer", "open source", "mentor for startups", "finance people", "education apps"];

const timings = new Map<string, { ms: number[]; failed: number }>();
const agent = new http.Agent({ keepAlive: true, maxSockets: 2_000 });

function call(step: string, method: "GET" | "POST", path: string, input: { cookie?: string; body?: string; headers?: Record<string, string>; expect?: string } = {}) {
  return new Promise<{ status: number; body: string; cookie: string }>((resolve) => {
    const started = performance.now();
    const done = (status: number, body: string, cookie = "") => {
      const entry = timings.get(step) ?? { ms: [], failed: 0 };
      entry.ms.push(performance.now() - started);
      if (status !== 200 || (input.expect && !body.includes(input.expect))) entry.failed += 1;
      timings.set(step, entry);
      resolve({ status, body, cookie });
    };
    const request = http.request(new URL(path, options.url), { method, agent, timeout: 60_000, headers: { "x-forwarded-for": "203.0.113.7", ...(input.cookie ? { cookie: input.cookie } : {}), ...input.headers } }, (response) => {
      let body = "";
      response.setEncoding("utf8").on("data", (part) => { body += part; }).on("end", () => done(response.statusCode ?? 0, body, (response.headers["set-cookie"] ?? []).map((value) => value.split(";")[0]).join("; ")));
    });
    request.on("timeout", () => request.destroy(new Error("timeout"))).on("error", () => done(0, "")).end(input.body);
  });
}

async function signIn(i: number): Promise<string | null> {
  const headers = { "content-type": "application/json" };
  const returnTo = `/e/${SLUG}`;
  const asked = await call("ask for a code", "POST", "/api/auth/otp/request", { headers, body: JSON.stringify({ email: email(i), returnTo }) });
  if (asked.status !== 200) return null;
  await wait(Math.random() * 3_000);
  const typed = await call("type the code", "POST", "/api/auth/otp/verify", { headers, body: JSON.stringify({ email: email(i), code: process.env.TEST_LOGIN_CODE, returnTo }) });
  return typed.status === 200 ? typed.cookie : null;
}

/** The search box calls a server action; its id is in the page's own scripts. */
async function searchAction(cookie: string): Promise<string> {
  const { body } = await call("", "GET", `/e/${SLUG}/search`, { cookie });
  for (const script of new Set([...body.matchAll(/\/_next\/static\/chunks\/[^"\\]+\.js/g)].map((match) => match[0]))) {
    const found = (await call("", "GET", script)).body.match(/createServerReference\)?\("([0-9a-f]+)"[^)]*"searchEventParticipants"/);
    if (found) return found[1]!;
  }
  throw new Error("Could not find the search action. Is this a production build of the app?");
}

async function person(i: number, action: string, cookie?: string | null) {
  await wait(Math.random() * ARRIVE_MS);
  const session = cookie ?? await signIn(i);
  if (!session) return false;
  for (let round = 0; round < 4; round++) {
    await call("people to meet", "GET", `/e/${SLUG}/matches`, { cookie: session, expect: "People to meet" });
    await wait(PACE * (1_000 + Math.random() * 4_000));
    await call("search", "POST", `/e/${SLUG}/search`, {
      cookie: session, headers: { "next-action": action, "content-type": "text/plain;charset=UTF-8", accept: "text/x-component" }, body: JSON.stringify([SLUG, pick(SEARCHES, i + round)]), expect: '"error":null',
    });
    await wait(PACE * (1_000 + Math.random() * 4_000));
    await call("connections", "GET", `/e/${SLUG}/connections`, { cookie: session, expect: "Connections" });
    await wait(PACE * (1_000 + Math.random() * 3_000));
  }
  return true;
}

async function setUp() {
  await tidyUp();
  await attendees.upsertMany(Array.from({ length: PEOPLE }, (_, i) => ({ name: `Crowd ${i + 1}`, email: email(i + 1) })));
  const { rows: people } = await query<{ id: string }>(`select id from registered_attendees where email like 'crowd%@example.com'`);
  const { rows: [community] } = await query<{ id: string }>(`insert into organizations (name, slug) values ('Crowd test', $1) returning id`, [SLUG]);
  await query(`insert into organization_members (organization_id, attendee_id, role) values ($1, $2, 'owner')`, [community!.id, people[0]!.id]);
  const event = await events.create({ organizationId: community!.id, organizerId: people[0]!.id, name: "Crowd test", slug: SLUG, startsAt: new Date(), endsAt: new Date(Date.now() + 6 * 3600_000), venue: "Hall", zones: ["Hall"] });
  await events.setStatus(event.id, "open");
  await events.attachRoster(event.id, people.map((row) => row.id));
  const repository = new PostgresParticipantRepository();
  const started = Date.now();
  for (const [i, { id }] of people.entries()) {
    await repository.saveProfile({
      eventId: event.id, attendeeId: id, designation: pick(["Founder", "ML Engineer", "Designer", "Student", "Teacher", "Doctor"], i * 7), domain: pick(FIELD_CHOICES, i * 5), aboutMe: null,
      mostImpressiveBuild: pick(["Air sensors in schools", "Search in Hindi", "Hiring a first engineer", "Voice notes for wards"], i * 11), intent: pick(Object.values(Intent), i * 13), interests: [pick(INTEREST_CHOICES, i), pick(INTEREST_CHOICES, i * 5 + 1), pick(INTEREST_CHOICES, i * 7 + 2)],
    });
  }
  for (;;) {
    const { rows: [state] } = await query<{ waiting: number }>(`select count(*)::int as waiting from event_participants p where p.event_id = $1 and not exists (select 1 from event_matches m where m.event_id = p.event_id and m.participant_id = p.attendee_id)`, [event.id]);
    if (!state!.waiting) break;
    if (Date.now() - started > 30 * 60_000) throw new Error(`${state!.waiting} people still have no list. Is a worker running?`);
    await wait(1_000);
  }
  console.log(`everyone's list was ready ${Math.round((Date.now() - started) / 1000)}s after the first profile was saved`);
}

async function tidyUp() {
  await query(`delete from organizations where slug = $1`, [SLUG]);
  await query(`delete from registered_attendees where email like 'crowd%@example.com'`);
}

async function main() {
  for (const address of [options.url!, process.env.DATABASE_URL ?? ""]) {
    if (!["localhost", "127.0.0.1"].includes(new URL(address || "http://missing").hostname)) throw new Error("This only runs against a copy on your own machine.");
  }
  if (!process.env.TEST_LOGIN_CODE) throw new Error("Set TEST_LOGIN_CODE, for the app and for this command.");
  await setUp();
  const first = await signIn(1);
  if (!first) throw new Error("The first person could not sign in. Was the app started with the same TEST_LOGIN_CODE and database?");
  const action = await searchAction(first);
  timings.clear();
  const arrived = (await Promise.all(Array.from({ length: PEOPLE }, (_, i) => person(i + 1, action, i === 0 ? first : null)))).filter(Boolean).length;

  let good = arrived === PEOPLE;
  console.log(`${arrived} of ${PEOPLE} people signed in`);
  for (const [step, { ms, failed }] of timings) {
    ms.sort((a, b) => a - b);
    const at = (share: number) => Math.round(ms[Math.min(ms.length - 1, Math.floor(ms.length * share))]!);
    const ok = !failed && at(0.95) <= LIMIT.usualMs && at(1) <= LIMIT.worstMs;
    good &&= ok;
    console.log(`${ok ? "ok  " : "SLOW"} ${step.padEnd(15)} usual ${at(0.5)} ms, slowest 5% ${at(0.95)} ms, worst ${at(1)} ms, ${failed} failed of ${ms.length}`);
  }
  if (!good) process.exitCode = 1;
}

main().catch((error) => { console.error("[crowd]", error instanceof Error ? error.message : error); process.exitCode = 1; })
  .finally(async () => { await tidyUp().catch(() => {}); agent.destroy(); await closePool(); });
