/**
 * Sign-in edges and layout: phone lookup still proves e-mail ownership,
 * magic links work once, a tampered cookie leads to a usable login page,
 * signing out ends access, and pages fit a phone screen.
 */
import { devices, expect, test, type Page } from "@playwright/test";
import { ORG, ORGANIZER, RUN, createEvent, db, enterCode, logOffset, loginMail, phone, rosterFile, sidewaysOverflow, signIn } from "./support";

const SLUG = `e2e-edges-${RUN}`;
const dana = { email: `e2e-dana-${RUN}@example.com`, phone: phone() };
const eli = { email: `e2e-eli-${RUN}@example.com`, phone: phone() };
const PHONE = { ...devices["Pixel 7"] };
delete (PHONE as { defaultBrowserType?: string }).defaultBrowserType;

test.describe.configure({ mode: "serial" });

test.describe("sign-in edges and phone layout", () => {
  let organizer: Page;

  test.beforeAll(async ({ browser }) => {
    organizer = await signIn(browser, ORGANIZER, `/orgs/${ORG}/events/new`, PHONE);
    await createEvent(organizer, SLUG);
    await organizer.goto(`/orgs/${ORG}/events/${SLUG}/roster`);
    await organizer.locator("#field-file").setInputFiles(rosterFile([
      { Name: "Dana Edge", Email: dana.email, Phone: dana.phone },
      { Name: "Eli Edge", Email: eli.email, Phone: eli.phone },
    ]));
    await organizer.getByRole("button", { name: "Add people" }).click();
    await expect(organizer.getByRole("status").first()).toContainText("Added 2 attendee");
  });

  test("organizer pages fit a phone and offer sign out", async () => {
    for (const path of ["", "/roster", "/analytics", "/settings", "/finish"]) {
      await organizer.goto(`/orgs/${ORG}/events/${SLUG}${path}`);
      expect(await sidewaysOverflow(organizer), `organizer${path || " dashboard"}`).toBeLessThanOrEqual(1);
      await expect(organizer.getByRole("button", { name: "Sign out" })).toHaveCount(1);
    }
  });

  test("sign-in masks the e-mail it sent to, then reaches the event", async ({ browser }) => {
    const page = await (await browser.newContext(PHONE)).newPage();
    const returnTo = `/e/${SLUG}/connections`;
    await page.goto(`/login?returnTo=${encodeURIComponent(returnTo)}`);
    await page.getByLabel("E-mail").fill(dana.email);
    const since = logOffset();
    await page.getByRole("button", { name: "Send sign-in code" }).click();
    await expect(page.getByRole("heading", { name: /Check your inbox|Enter your code/ })).toBeVisible();
    await expect(page.locator("body")).not.toContainText(dana.email);
    await enterCode(page, dana.email, since, returnTo);

    for (const path of ["/connections", "/matches"]) {
      await page.goto(`/e/${SLUG}${path}`);
      expect(await sidewaysOverflow(page), path).toBeLessThanOrEqual(1);
    }

    await page.getByRole("button", { name: "Sign out" }).click();
    await page.waitForURL("**/login**");
    await page.goto(`/e/${SLUG}/connections`);
    await expect(page).toHaveURL(/\/login/);
  });

  test("a magic link signs in once and cannot be reused", async ({ browser, baseURL }) => {
    const page = await (await browser.newContext()).newPage();
    const since = logOffset();
    const response = await page.request.post("/api/auth/otp/request", {
      headers: { "content-type": "application/json", origin: baseURL! },
      data: { email: eli.email, returnTo: `/e/${SLUG}/profile` },
    });
    expect(response.ok()).toBe(true);
    const { link } = await loginMail(eli.email, since);
    const local = link!.replace(/^https?:\/\/[^/]+/, "");
    await page.goto(local);
    await expect(page).toHaveURL(new RegExp(`/e/${SLUG}/profile`));

    const other = await (await browser.newContext()).newPage();
    await other.goto(local);
    await expect(other).toHaveURL(/\/login/);
  });

  test("signing in from the first page reaches the person's own event", async ({ browser }) => {
    const page = await (await browser.newContext(PHONE)).newPage();
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Bridge" })).toBeVisible();
    await expect(page.locator("main")).toContainText("Powered by UPAI Labs Foundation");
    await page.getByRole("link", { name: "Sign in" }).click();
    await page.locator('input[type="email"]').fill(dana.email);
    const since = logOffset();
    await page.getByRole("button", { name: "Send sign-in code" }).click();
    await enterCode(page, dana.email, since, `/e/${SLUG}/profile`);
  });

  test("the event page signs people in on the spot", async ({ browser }) => {
    const page = await (await browser.newContext(PHONE)).newPage();
    await page.goto(`/e/${SLUG}`);
    await expect(page.locator("main")).toContainText("Riverside Hall");
    expect(await sidewaysOverflow(page), "event page").toBeLessThanOrEqual(1);
    await page.getByLabel("Your registered e-mail").fill(dana.email);
    const since = logOffset();
    await db(`delete from login_challenges where email = $1`, [dana.email]);
    await page.getByRole("button", { name: "Send sign-in code" }).click();
    await enterCode(page, dana.email, since, `/e/${SLUG}/profile`);
  });

  test("someone on two live events chooses one, and can switch", async ({ browser }) => {
    const second = `${SLUG}-two`;
    await createEvent(organizer, second);
    await organizer.goto(`/orgs/${ORG}/events/${second}/roster`);
    await organizer.locator("#field-file").setInputFiles(rosterFile([{ Name: "Eli Edge", Email: eli.email }]));
    await organizer.getByRole("button", { name: "Add people" }).click();
    await expect(organizer.getByRole("status").first()).toContainText("Added 1 attendee");

    const page = await signIn(browser, eli.email, "/", PHONE, "/my-events");
    await expect(page.getByRole("heading", { name: "Which event are you here for?" })).toBeVisible();
    await expect(page.getByRole("radio")).toHaveCount(2);
    await expect(page.locator("main")).toContainText(/5:00 pm · Riverside Hall/);
    expect(await sidewaysOverflow(page), "choosing an event").toBeLessThanOrEqual(1);
    await page.getByRole("radio", { name: second }).check();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.waitForURL(`**/e/${second}/profile`);
    await page.getByRole("link", { name: second }).click();
    await page.getByRole("radio", { name: new RegExp(`^${SLUG} `) }).check();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.waitForURL(`**/e/${SLUG}/profile`);

    // Only places on the person's own list are followed.
    await page.goto("/my-events?go=https://evil.example");
    await expect(page.getByRole("heading", { name: "Which event are you here for?" })).toBeVisible();
  });

  test("a tampered session cookie leads to a usable login page", async ({ browser, baseURL }) => {
    const context = await browser.newContext();
    await context.addCookies([{ name: "mb_session", value: "tampered.value", url: baseURL! }]);
    const page = await context.newPage();
    await page.goto(`/e/${SLUG}/matches`);
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByLabel("E-mail")).toBeVisible();
  });
});
