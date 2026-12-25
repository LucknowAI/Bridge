/**
 * The documented journey, in order: an organizer sets up an event and
 * imports the roster; invited attendees sign in and complete profiles; the
 * worker matches them; search finds people; an intro is requested and
 * accepted; contacts appear only then, if shared; a venue question is asked and
 * answered; a third attendee sees none of it; closing the event freezes it.
 */
import { expect, test, type Page } from "@playwright/test";
import { ORG, ORGANIZER, RUN, createEvent, phone, requestCode, rosterFile, signIn } from "./support";

const SLUG = `e2e-${RUN}`;
const people = {
  alice: { name: "Alice E2E", designation: "ML Engineer", field: "AI and data", ask: "Search that understands Hindi", interests: ["AI", "Startups", "Data"], intent: "Meeting new people" },
  bob: { name: "Bob E2E", designation: "Product Designer", field: "Design", ask: "Designing for climate teams", interests: ["AI", "Design", "Climate"], intent: "Meeting new people" },
  carol: { name: "Carol E2E", designation: "Founder", field: "Something else", ask: "Hiring your first engineer", interests: ["AI", "Finance"], intent: "Hiring" },
};
type Person = keyof typeof people;
const email = (key: Person | "stranger" | "late-typo") => `e2e-${key}-${RUN}@example.com`;

test.describe.configure({ mode: "serial" });

test.describe("organizer to meeting", () => {
  let organizer: Page;
  const pages = {} as Record<Person, Page>;

  test("organizer creates the event and imports the roster", async ({ browser }) => {
    organizer = await signIn(browser, ORGANIZER, `/orgs/${ORG}/events/new`);
    await createEvent(organizer, SLUG);
    const rows = (Object.keys(people) as Person[]).map((key) => ({ Guest: people[key].name, Email: email(key), Phone: phone(), "Attending?": "Yes" }));
    await organizer.goto(`/orgs/${ORG}/events/${SLUG}/roster`);
    await organizer.getByRole("link", { name: "Choose a file" }).click();
    await organizer.locator("#field-file").setInputFiles(rosterFile([
      ...rows, { Guest: "Broken Row", Email: "not-an-email" }, { Guest: "Not Coming", Email: email("stranger"), "Attending?": "No" },
    ]));
    await organizer.getByRole("button", { name: "Check the list" }).click();
    const main = organizer.locator("main");
    await expect(main).toContainText(/Ready to add\s*3/);
    await expect(main).toContainText(/Said they are not coming\s*1/);
    await expect(main).toContainText("Row 5");
    await expect(main).toContainText("The e-mail address is not complete.");
    // "Guest" is not a name Bridge knows, so the organiser says what it is.
    await organizer.getByLabel("Guest").selectOption("Name");
    const add = organizer.getByRole("button", { name: "Add 3 people" });
    await expect(add).toBeDisabled();
    await organizer.getByLabel(/They registered for this event/).check();
    await add.click();
    await expect(organizer.getByRole("status").first()).toContainText("Added 3 people");
    await expect(main).toContainText(people.alice.name);
  });

  test("invitations go out in the background, and one more person is added by hand", async () => {
    await organizer.getByLabel(/3 not invited yet/).check();
    await organizer.getByRole("button", { name: "Invite 3" }).click();
    await expect(organizer.getByRole("status").first()).toContainText("Sending 3 invitations");
    await expect(async () => {
      await organizer.goto(`/orgs/${ORG}/events/${SLUG}/roster?show=invited`);
      await expect(organizer.locator("li.row-person")).toHaveCount(3, { timeout: 500 });
    }).toPass({ timeout: 30_000 });

    await organizer.goto(`/orgs/${ORG}/events/${SLUG}/roster`);
    await organizer.getByRole("textbox", { name: "Name", exact: true }).fill("Late Arrival");
    await organizer.getByRole("textbox", { name: "E-mail", exact: true }).fill(email("late-typo"));
    await organizer.getByRole("button", { name: "Add and invite" }).click();
    await expect(organizer.getByRole("status").first()).toContainText("Their invitation is on its way");
    await organizer.getByRole("link", { name: "Open Late Arrival" }).click();
    await expect(organizer.getByRole("heading", { name: "Late Arrival" })).toBeVisible();
    await organizer.getByRole("button", { name: "Remove Late" }).click();
    await expect(organizer.getByText("Removed. They are signed out")).toBeVisible();
  });

  test("an uninvited e-mail cannot sign in", async ({ browser }) => {
    const page = await (await browser.newContext()).newPage();
    expect((await requestCode(page, email("stranger"), `/e/${SLUG}/profile`)).outcome).toBe("unregistered");
  });

  test("invited attendees sign in and complete their profiles", async ({ browser }) => {
    for (const key of Object.keys(people) as Person[]) {
      const page = pages[key] = await signIn(browser, email(key), `/e/${SLUG}/profile`);
      const person = people[key];
      await expect(page.getByRole("heading", { name: "Five quick questions" })).toBeVisible();
      await expect(page.getByRole("navigation", { name: "Event" })).toHaveCount(0);
      if (key === "alice") {
        // An unfinished form says what is missing and keeps the answers given.
        await page.getByLabel("What do you do?").fill(person.designation);
        await page.getByRole("button", { name: "See who to meet" }).click();
        for (const missing of ["Choose what you are looking for", "Choose your field", "Pick at least one interest", "Give people one thing to ask you about"]) {
          await expect(page.getByText(missing)).toBeVisible();
        }
        await expect(page.getByLabel("What do you do?")).toHaveValue(person.designation);
      }
      await page.getByRole("radio", { name: person.intent }).check();
      await page.getByLabel("What do you do?").fill(person.designation);
      await page.getByRole("radio", { name: person.field, exact: true }).check();
      if (person.field === "Something else") await page.getByLabel("Which field?").fill("Climate finance");
      for (const interest of person.interests) await page.getByRole("checkbox", { name: interest, exact: true }).check();
      await page.getByLabel("People can ask me about").fill(person.ask);
      await page.getByLabel("LinkedIn").fill(`linkedin.com/in/${key}-e2e?utm=x`);
      await page.getByLabel("Portfolio or website").fill(`${key}.example.com`);
      await page.getByRole("button", { name: "See who to meet" }).click();
      await page.waitForURL(/\/matches\?saved=1/);
    }
  });

  test("the worker matches the first person to save without a manual refresh", async () => {
    const alice = pages.alice;
    await expect(async () => {
      await alice.goto(`/e/${SLUG}/matches`);
      await expect(alice.locator("article", { hasText: people.bob.name }).getByRole("button", { name: "Want to meet" })).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 45_000, intervals: [1500] });
  });

  test("search finds others and never the searcher", async () => {
    const alice = pages.alice;
    await alice.goto(`/e/${SLUG}/search`);
    await alice.getByLabel("Describe who you are looking for").fill("designer working on climate");
    await alice.getByRole("button", { name: "Search" }).click();
    const results = alice.locator("article");
    await expect(results.filter({ hasText: people.bob.name })).toHaveCount(1);
    await expect(results.filter({ hasText: people.alice.name })).toHaveCount(0);
    await alice.getByRole("button", { name: "Someone hiring" }).click();
    await expect(results.filter({ hasText: people.carol.name })).toHaveCount(1);
    await expect(results.first()).toContainText("Climate finance");
  });

  test("contacts appear only after acceptance, and only when their owner shares them", async () => {
    const { alice, bob } = pages;
    await alice.goto(`/e/${SLUG}/matches`);
    await alice.locator("article", { hasText: people.bob.name }).getByRole("button", { name: "Want to meet" }).click();
    await alice.waitForURL(/connections\?requested=1/);
    await expect(alice.locator("main")).not.toContainText(email("bob"));

    await bob.goto(`/e/${SLUG}/connections`);
    await bob.getByRole("button", { name: "Accept" }).first().click();
    await bob.waitForLoadState("networkidle");
    // Accepting alone shares nothing: Bob left both switches off.
    await alice.goto(`/e/${SLUG}/connections`);
    await expect(alice.locator("main")).toContainText("have not shared");
    await expect(alice.locator("main")).not.toContainText(email("bob"));

    await bob.getByRole("button", { name: "Share my e-mail" }).click();
    await bob.waitForURL(/shared=email/);
    await alice.reload();
    await expect(alice.locator("main")).toContainText(email("bob"));
    await expect(alice.getByRole("link", { name: /LinkedIn of Bob E2E/ })).toHaveAttribute("href", "https://www.linkedin.com/in/bob-e2e");
    await expect(alice.getByRole("link", { name: /Portfolio of Bob E2E/ })).toHaveAttribute("href", "https://bob.example.com/");
  });

  test("a saved profile can be changed, and hiding it takes the person out of search", async () => {
    const { alice, carol } = pages;
    await carol.goto(`/e/${SLUG}/profile`);
    await expect(carol.getByLabel("Which field?")).toHaveValue("Climate finance");
    await carol.getByLabel("Your field").selectOption("Finance");
    await expect(carol.getByLabel("Which field?")).toHaveCount(0);
    await carol.getByLabel("Show my profile to other attendees").uncheck();
    await carol.getByRole("button", { name: "Save profile" }).click();
    await carol.waitForURL(/\/matches\?saved=1/);
    await expect(carol.locator("main")).toContainText("Your profile is hidden");
    await alice.goto(`/e/${SLUG}/search`);
    await alice.getByRole("button", { name: "Someone hiring" }).click();
    await expect(alice.locator("main")).toContainText(/Nobody fits|for “Someone hiring”/);
    await expect(alice.locator("article", { hasText: people.carol.name })).toHaveCount(0);
    await alice.goto(`/e/${SLUG}/connections`);
  });

  test("a venue question is answered voluntarily and only the asker sees the zone", async () => {
    const { alice, bob, carol } = pages;
    await alice.getByRole("button", { name: "Ask where they are" }).click();
    await alice.waitForURL(/asked=1/);
    await expect(alice.locator("main")).toContainText("Waiting for a reply");

    await bob.goto(`/e/${SLUG}/connections`);
    await expect(bob.locator("main")).toContainText(`${people.alice.name} is asking where you are`);
    await bob.getByLabel("Where you are").first().selectOption("Cafe");
    await bob.getByRole("button", { name: `Share with ${people.alice.name}` }).click();
    await bob.waitForURL(/replied=1/);

    await alice.goto(`/e/${SLUG}/connections`);
    await expect(alice.locator("main")).toContainText(/Last seen at Cafe, (just now|1 minute ago)/);
    await carol.goto(`/e/${SLUG}/connections`);
    const carolView = carol.locator("main");
    for (const hidden of [email("alice"), email("bob"), "Cafe"]) await expect(carolView).not.toContainText(hidden);
  });

  test("someone unwelcome is hidden and reported, and the organiser reads it", async () => {
    const { alice, carol } = pages;
    await carol.goto(`/e/${SLUG}/matches`);
    await carol.locator("article", { hasText: people.alice.name }).getByRole("button", { name: "Want to meet" }).click();
    await carol.waitForURL(/connections\?requested=1/);

    await alice.goto(`/e/${SLUG}/connections`);
    await alice.locator("article", { hasText: people.carol.name }).getByRole("link", { name: /Hide or report/ }).click();
    await expect(alice.getByRole("heading", { name: `Hide ${people.carol.name}?` })).toBeVisible();
    await alice.getByLabel(/Also tell the organiser/).check();
    await alice.getByLabel("What happened?").fill("She kept calling after I said no.");
    await alice.getByRole("button", { name: "Hide Carol" }).click();
    await alice.waitForURL(/hidden=reported/);
    await expect(alice.locator("main")).not.toContainText(people.carol.name);
    await carol.goto(`/e/${SLUG}/connections`);
    await expect(carol.locator("main")).not.toContainText(people.alice.name);

    await organizer.goto(`/orgs/${ORG}/events/${SLUG}`);
    await organizer.getByRole("link", { name: "Read" }).click();
    await expect(organizer.locator("article")).toContainText("She kept calling after I said no.");
    await expect(organizer.locator("main")).not.toContainText(people.alice.name);
    await organizer.getByRole("button", { name: "Mark as handled" }).click();
    await expect(organizer.getByText("Handled", { exact: true })).toBeVisible();
  });

  test("leaving deletes the profile and, with no other event, the account", async () => {
    const { bob, carol } = pages;
    await carol.goto(`/e/${SLUG}/profile`);
    await carol.getByRole("link", { name: "Leave and delete" }).click();
    await carol.getByRole("button", { name: "Leave and delete" }).click();
    await carol.waitForURL(/\/\?left=1/);
    await expect(carol.locator("main")).toContainText("Your profile and your account are deleted");
    expect((await requestCode(carol, email("carol"), "/")).outcome).toBe("unregistered");
    await bob.goto(`/e/${SLUG}/search`);
    await bob.getByLabel("Describe who you are looking for").fill("Carol");
    await bob.getByRole("button", { name: "Search", exact: true }).click();
    await expect(bob.locator("article", { hasText: people.carol.name })).toHaveCount(0);
  });

  test("the policies are readable by anyone", async ({ browser }) => {
    const page = await (await browser.newContext()).newPage();
    await page.goto("/");
    await page.getByRole("link", { name: "Privacy Policy" }).click();
    await expect(page.getByRole("heading", { name: "Who sees it" })).toBeVisible();
    await page.getByRole("link", { name: "Terms" }).click();
    await expect(page.getByRole("heading", { name: "For organisers" })).toBeVisible();
  });

  test("analytics counts the accepted intro", async () => {
    await organizer.goto(`/orgs/${ORG}/events/${SLUG}/analytics`);
    await expect(organizer.locator("main")).toContainText(/Agreed to meet\s*1/);
  });

  test("closing the event keeps matches readable and stops changes", async () => {
    await organizer.goto(`/orgs/${ORG}/events/${SLUG}/settings`);
    await organizer.getByRole("link", { name: "Finish now" }).click();
    await organizer.getByRole("button", { name: "Finish event" }).click();
    await expect(organizer.getByText("Finished", { exact: true })).toBeVisible();

    const { alice } = pages;
    await alice.goto(`/e/${SLUG}/matches`);
    await expect(alice.locator("main")).toContainText("has closed");
    await expect(alice.locator("main")).toContainText(people.bob.name);
    await expect(alice.getByRole("button", { name: "Want to meet" })).toHaveCount(0);
    await alice.goto(`/e/${SLUG}/profile`);
    await expect(alice).toHaveURL(new RegExp(`/e/${SLUG}$`));
  });
});
