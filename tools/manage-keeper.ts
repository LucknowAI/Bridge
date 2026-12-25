/**
 * Who is on the Bridge team. Only someone with access to the server can
 * change it; there is no button for it in the app.
 *
 *   npm run keeper -- add <email> ["Name"]   they set up an authenticator app at their next sign-in
 *   npm run keeper -- reset <email>          lost phone: they set it up again
 *   npm run keeper -- remove <email>
 */
import "dotenv/config";
import { attendees, audit, closePool, keepers } from "@match-maker/db";

async function main() {
  const [command, emailText, name] = process.argv.slice(2);
  const email = (emailText ?? "").trim().toLowerCase();
  if (!["add", "reset", "remove"].includes(command ?? "") || !email.includes("@")) throw new Error("Usage: npm run keeper -- <add|reset|remove> <email> [name]");
  if (command === "add" && !(await attendees.findByEmail(email))) await attendees.upsertMany([{ email, name: name?.trim() || email.split("@")[0] }]);
  const person = await attendees.findByEmail(email);
  if (!person) throw new Error(`Nobody has the e-mail ${email}`);
  if (command === "add") await keepers.add(person.id);
  else if (!(await (command === "reset" ? keepers.reset : keepers.remove)(person.id))) throw new Error(`${email} is not a Bridge Keeper`);
  await audit.record({ action: `keeper.${command}`, subjectId: person.id });
  console.info(command === "add" ? `${email} is a Bridge Keeper. They sign in and set up an authenticator app at /keepers` : command === "reset" ? `${email} sets up a new authenticator app at the next sign-in` : `${email} is no longer a Bridge Keeper`);
}

main().then(() => closePool()).catch(async (error) => {
  console.error("[keeper]", error instanceof Error ? error.message : error);
  await closePool().catch(() => {});
  process.exit(1);
});
