/**
 * Builds a lively local event out of made-up people, so every screen can be
 * tried with content in it: profiles, matches, requests waiting for you, and
 * connections between others. Running it again starts the event over.
 *
 *   npm run db:simulate
 *
 * Everyone uses an @example.com address. With TEST_LOGIN_CODE set they all
 * sign in with that code, and the addresses in TEST_LOGIN_EMAILS are added to
 * the event, with the profile they saved at another event if they have one. Refuses any
 * database that is not on this machine.
 */
import "dotenv/config";
import { attendees, closePool, events, query } from "@match-maker/db";
import { PostgresIntroRepository } from "../apps/web/src/infrastructure/postgres/intro.repo";
import { PostgresParticipantRepository } from "../apps/web/src/infrastructure/postgres/participant.repo";
import { Intent } from "../apps/web/src/domain/participant/intent";

const EVENT = "test-event";
const ORGANIZATION = "test-community";
const BUILDER = "builder@example.com";

type Person = [name: string, role: string, domain: string, intent: Intent, interests: string, about: string, built: string];
const I = Intent;
const PEOPLE: Person[] = [
  ["Priya Nair", "Product Designer", "Design", I.LOOKING_FOR_COLLABORATORS, "AI, design systems, health", "I design tools for small clinics.", "A booking app used by 40 clinics"],
  ["Arjun Mehta", "ML Engineer", "AI", I.LOOKING_FOR_COFOUNDER, "RAG, startups, Hindi NLP", "I build search over messy documents.", "A Hindi legal search engine"],
  ["Sana Qureshi", "Founder", "Education", I.HIRING, "education, startups, AI", "Running a tutoring startup in Lucknow.", "A tutoring app with 5,000 students"],
  ["Rohit Verma", "Final-year student", "AI", I.LOOKING_FOR_WORK, "RAG, open source, Python", "Looking for my first full-time ML role.", "An open source PDF chunker"],
  ["Neha Agarwal", "Angel investor", "Investing", I.INVESTING, "startups, climate, health", "I write first cheques for founders outside metros.", "A portfolio of 14 small companies"],
  ["Imran Sheikh", "Founder", "Climate", I.RAISING_FUNDING, "climate, hardware, startups", "Low-cost air quality monitors for schools.", "Sensors in 60 schools"],
  ["Kavya Iyer", "Staff Engineer", "Cloud", I.MENTORING, "open source, Kubernetes, careers", "I like helping people through their first big system.", "A build system used by 300 engineers"],
  ["Dev Tripathi", "Backend Developer", "Cloud", I.SEEKING_MENTOR, "Kubernetes, Go, open source", "Two years in, trying to grow into system design.", "A queue that survives restarts"],
  ["Ayesha Khan", "Data Scientist", "Health", I.LOOKING_FOR_COLLABORATORS, "health, AI, public data", "I work with hospital data.", "A model that flags missed follow-ups"],
  ["Manish Gupta", "Marketing Lead", "Marketing", I.NETWORKING, "startups, content, community", "I help developer products find users.", "A newsletter with 12,000 readers"],
  ["Ritika Singh", "Frontend Engineer", "Web", I.LOOKING_FOR_WORK, "React, accessibility, design systems", "I care about interfaces that work for everyone.", "An accessible date picker"],
  ["Farhan Ali", "CTO", "Fintech", I.HIRING, "Go, fintech, Kubernetes", "Hiring two backend engineers.", "Payments for 900 shops"],
  ["Ishita Rao", "Researcher", "AI", I.MENTORING, "Hindi NLP, research, speech", "I study speech models for Indian languages.", "A dataset of 200 hours of Awadhi"],
  ["Saurabh Yadav", "Student", "Web", I.SEEKING_MENTOR, "React, careers, open source", "Second year, learning by building.", "A bus tracker for my campus"],
  ["Meenal Joshi", "Community Manager", "Community", I.NETWORKING, "community, events, education", "I run meetups for women in tech.", "A community of 2,000 people"],
  ["Harsh Vardhan", "Robotics Engineer", "Hardware", I.LOOKING_FOR_COFOUNDER, "hardware, robotics, agriculture", "Building a weeding robot for small farms.", "A robot that weeds two acres a day"],
  ["Zoya Rizvi", "UX Researcher", "Design", I.NETWORKING, "design, health, research", "I talk to users so teams stop guessing.", "A research library my company still uses"],
  ["Nikhil Saxena", "AI Engineer", "AI", I.LOOKING_FOR_COLLABORATORS, "agents, RAG, open source", "Agents that do boring office work.", "An agent that files GST returns"],
  ["Pooja Mishra", "Product Manager", "Fintech", I.NETWORKING, "fintech, AI, startups", "Moving from banking to startups.", "A loan flow that takes four minutes"],
  ["Tarun Bajpai", "Farmer and developer", "Agriculture", I.LOOKING_FOR_COLLABORATORS, "agriculture, hardware, climate", "I farm in Barabanki and write software.", "A mandi price alert on SMS"],
  ["Ananya Das", "Security Engineer", "Security", I.MENTORING, "security, careers, AI", "Happy to review anyone's first threat model.", "A scanner for leaked keys"],
  ["Yusuf Ansari", "Game Developer", "Games", I.LOOKING_FOR_COFOUNDER, "games, design, startups", "Games rooted in Lucknow stories.", "A puzzle game with 80,000 installs"],
  ["Shreya Pandey", "Doctor", "Health", I.LOOKING_FOR_COLLABORATORS, "health, AI, speech", "I want less typing and more time with patients.", "A voice notes tool for my ward"],
  ["Vikram Chauhan", "Seed investor", "Investing", I.INVESTING, "AI, fintech, startups", "I look for founders who ship every week.", "A fund for tier-2 cities"],
];

const emailOf = (name: string) => `${name.split(" ")[0].toLowerCase()}.test@example.com`;
const handleOf = (name: string) => `${name.toLowerCase().replace(/\s+/g, "-")}-bridge-test`;

async function main() {
  const host = new URL(process.env.DATABASE_URL ?? "postgres://missing").hostname;
  if (!["localhost", "127.0.0.1", "postgres"].includes(host)) throw new Error("This only runs against a database on your own machine.");
  const testers = (process.env.TEST_LOGIN_EMAILS ?? "").split(",").map((item) => item.trim().toLowerCase()).filter(Boolean);

  await attendees.upsertMany([
    { name: "Bela Builder", email: BUILDER, phone: null },
    ...PEOPLE.map(([name], index) => ({ name, email: emailOf(name), phone: `+9170000000${String(index).padStart(2, "0")}` })),
  ]);
  const idOf = async (email: string) => (await attendees.findByEmail(email))?.id;
  for (const email of testers) if (!(await idOf(email))) await attendees.upsertMany([{ name: email.split("@")[0], email, phone: null }]);

  const { rows: [org] } = await query<{ id: string }>(
    `insert into organizations (name, slug) values ('Test Community', $1) on conflict (slug) do update set name = excluded.name returning id`, [ORGANIZATION]);
  const builder = (await idOf(BUILDER))!;
  await query(`insert into organization_members (organization_id, attendee_id, role) values ($1, $2, 'owner') on conflict do nothing`, [org.id, builder]);
  await query(`delete from events where organization_id = $1 and slug = $2`, [org.id, EVENT]);
  const { rows: [event] } = await query<{ id: string }>(
    `insert into events (organization_id, name, slug, description, status, zones, starts_at, ends_at, venue)
     values ($1, 'Bridge Test Event', $2, 'A pretend event full of made-up people.', 'open', '["Main hall","Food area","Help desk","Lawn"]'::jsonb,
             date_trunc('hour', now()) + interval '1 hour', date_trunc('hour', now()) + interval '6 hours', 'Riverside Hall, Lucknow') returning id`,
    [org.id, EVENT]);
  await query(`insert into event_organizers (event_id, attendee_id, role) values ($1, $2, 'owner')`, [event.id, builder]);

  const ids = await Promise.all(PEOPLE.map(async ([name]) => (await idOf(emailOf(name)))!));
  const testerIds = await Promise.all(testers.map(async (email) => (await idOf(email))!));
  await events.attachRoster(event.id, [...ids, ...testerIds]);

  const participants = new PostgresParticipantRepository();
  // The last two stay unsigned-in, so the organizer sees more than one status.
  for (const [index, [name, designation, domain, intent, interests, aboutMe, mostImpressiveBuild]] of PEOPLE.slice(0, -2).entries()) {
    await events.markClaimed(event.id, ids[index]);
    await participants.saveProfile({
      eventId: event.id, attendeeId: ids[index], designation, domain, intent, aboutMe, mostImpressiveBuild, selfDescription: null,
      yearsOfExperience: (index * 3) % 14, interests: interests.split(", "), visible: true,
      linkedinUrl: `https://www.linkedin.com/in/${handleOf(name)}`, githubUrl: index % 3 ? null : `https://github.com/${handleOf(name)}`,
      portfolioUrl: index % 4 === 1 ? `https://${handleOf(name)}.example.com/` : null,
      shareEmail: index % 2 === 0, sharePhone: index % 4 === 0,
    });
  }

  // Testers who filled in a profile at another event keep it here; the rest start from an empty form.
  for (const attendeeId of testerIds) {
    const { rows: [earlier] } = await query<{ event_id: string }>(
      `select event_id from event_participants where attendee_id = $1 and event_id <> $2 and profile_updated_at is not null order by profile_updated_at desc limit 1`,
      [attendeeId, event.id]);
    const profile = earlier && await participants.findProfile(earlier.event_id, attendeeId);
    if (profile) await participants.saveProfile({ ...profile, eventId: event.id });
  }

  const intros = new PostgresIntroRepository();
  const ask = (from: number, recipientId: string, message: string | null = null) => intros.create({ eventId: event.id, requesterId: ids[from], recipientId, message });
  for (const [from, to] of [[2, 3], [6, 7], [5, 4], [15, 19]]) await intros.respond(event.id, (await ask(from, ids[to])).id, ids[to], "accepted");
  for (const [from, to] of [[8, 22], [11, 7], [17, 1]].filter(([, to]) => to < PEOPLE.length - 2)) await ask(from, ids[to]);
  for (const testerId of testerIds) {
    await ask(0, testerId, "Saw you are coming too. Would love to compare notes.");
    await ask(17, testerId, null);
  }

  console.log(`[simulate] ${PEOPLE.length} made-up people, ${testers.length} tester(s) in "Bridge Test Event"`);
  console.log(`[simulate] attendees: http://localhost:3000/e/${EVENT}   organizer: ${BUILDER}`);
}

main().then(() => closePool()).catch(async (error) => {
  console.error("[simulate] failed:", error instanceof Error ? error.message : error);
  await closePool().catch(() => {});
  process.exit(1);
});
