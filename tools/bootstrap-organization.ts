/**
 * Creates a community and its owner, for a new database or by hand:
 *
 *   npm run org:init -- "AI Community" ai-community owner@example.com "Asha Menon"
 *
 * Safe to run again. The owner signs in with an e-mail code and does the rest in the app.
 */
import "dotenv/config";
import { attendees, closePool, query } from "@match-maker/db";
import { slugify } from "../apps/web/src/domain/shared/value-objects";

async function main() {
  const [name, slugText, emailText, ownerName] = process.argv.slice(2);
  const slug = slugify(slugText ?? "");
  const email = (emailText ?? "").trim().toLowerCase();
  if (!name?.trim() || !slug || !email.includes("@")) throw new Error("Usage: npm run org:init -- <community name> <short-name> <owner e-mail> [owner name]");

  if (!(await attendees.findByEmail(email))) await attendees.upsertMany([{ email, name: ownerName?.trim() || email.split("@")[0] }]);
  const owner = (await attendees.findByEmail(email))!;
  const { rows: [community] } = await query<{ id: string }>(
    `insert into organizations (name, slug) values ($1, $2) on conflict (slug) do update set name = excluded.name returning id`, [name.trim(), slug]);
  await query(
    `insert into organization_members (organization_id, attendee_id, role) values ($1, $2, 'owner')
     on conflict (organization_id, attendee_id) do update set role = 'owner'`, [community!.id, owner.id]);
  console.info(`Community ready. ${email} signs in and starts at /orgs/${slug}/events`);
}

main().then(() => closePool()).catch(async (error) => {
  console.error("[org:init] failed:", error instanceof Error ? error.message : error);
  await closePool().catch(() => {});
  process.exit(1);
});
