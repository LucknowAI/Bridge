/**
 * A community joins: an organiser asks from the first page and confirms the
 * address, a Bridge Keeper passes the second sign-in step and approves, the
 * organiser starts, and the Keeper pauses and starts the community again.
 */
import { devices, expect, test, type Page } from "@playwright/test";
import { totpCode } from "../../packages/auth/src/totp";
import { ORGANIZER, RUN, db, enterCode, logOffset, loginMail, requestCode, sidewaysOverflow, signIn } from "./support";

const PHONE = { ...devices["Pixel 7"] };
delete (PHONE as { defaultBrowserType?: string }).defaultBrowserType;
const NAME = `Riverside ${RUN}`;
const dev = `e2e-dev-${RUN}@example.com`;
const kim = `e2e-kim-${RUN}@example.com`;

test.describe.configure({ mode: "serial" });

test.describe("joining Bridge", () => {
  let keeper: Page;
  let organiser: Page;

  test("an organiser asks to join from the first page", async ({ browser }) => {
    const page = await (await browser.newContext(PHONE)).newPage();
    await page.goto("/");
    await page.getByRole("link", { name: "Run your event on Bridge" }).click();
    await page.getByRole("textbox", { name: "Your name" }).fill("Dev Malhotra");
    await page.getByRole("textbox", { name: "E-mail" }).fill(dev);
    await page.getByRole("textbox", { name: "Community or company" }).fill(NAME);
    await page.getByRole("textbox", { name: "City" }).fill("Lucknow");
    await page.getByRole("textbox", { name: "Website or LinkedIn page" }).fill("not a link");
    await page.getByRole("button", { name: "Ask to join" }).click();
    await expect(page.getByText("Enter a web address")).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Your name" })).toHaveValue("Dev Malhotra");
    await page.getByRole("textbox", { name: "Website or LinkedIn page" }).fill("linkedin.com/company/riverside");
    const since = logOffset();
    await page.getByRole("button", { name: "Ask to join" }).click();
    await expect(page.getByLabel("Six-digit code")).toBeVisible();
    await page.getByLabel("Six-digit code").fill("000000");
    await page.getByRole("button", { name: "Send my request" }).click();
    await expect(page.getByText("That code did not work")).toBeVisible();
    await page.getByLabel("Six-digit code").fill((await loginMail(dev, since)).code);
    await page.getByRole("button", { name: "Send my request" }).click();
    await expect(page.getByRole("heading", { name: "Request sent" })).toBeVisible();
    expect(await sidewaysOverflow(page), "joining").toBeLessThanOrEqual(1);
    // Asking gives no way in yet.
    expect((await requestCode(page, dev, "/")).outcome).toBe("unregistered");
  });

  test("the Keepers' pages do not exist for anyone else", async ({ browser }) => {
    const page = await signIn(browser, ORGANIZER, "/my-events");
    for (const path of ["/keepers", "/keepers/code", "/keepers/requests", "/keepers/communities"]) expect((await page.goto(path))!.status(), path).toBe(404);
  });

  test("a Keeper sets up the second step, and is asked for it before anything else", async ({ browser }) => {
    await db(`insert into registered_attendees (name, email) values ('Kim Keeper', $1)`, [kim]);
    await db(`insert into bridge_keepers (attendee_id) select id from registered_attendees where email = $1`, [kim]);
    keeper = await signIn(browser, kim, "/keepers", PHONE, "/keepers/code");
    await keeper.goto("/keepers/communities");
    await expect(keeper).toHaveURL(/\/keepers\/code/);
    const secret = (await keeper.locator(".secret").textContent())!.replace(/\s/g, "");
    const box = keeper.getByLabel("Code from your authenticator app");
    await box.fill("000000");
    await keeper.getByRole("button", { name: "Continue" }).click();
    await expect(keeper.getByText("That code did not work")).toBeVisible();
    await box.fill(totpCode(secret, Math.floor(Date.now() / 30_000)));
    await keeper.getByRole("button", { name: "Continue" }).click();
    await expect(keeper.getByRole("heading", { name: "All of Bridge" })).toBeVisible();
  });

  test("the Keeper approves, and the organiser creates the first event", async ({ browser }) => {
    await keeper.getByRole("link", { name: `Review ${NAME}` }).click();
    await expect(keeper.locator("main")).toContainText("linkedin.com/company/riverside");
    expect(await sidewaysOverflow(keeper), "a request").toBeLessThanOrEqual(1);
    await keeper.getByRole("button", { name: "Approve and invite Dev" }).click();
    await expect(keeper.getByRole("heading", { name: NAME })).toBeVisible();
    await expect(keeper.getByText("Invited", { exact: true })).toBeVisible();

    const page = await (await browser.newContext(PHONE)).newPage();
    const { since } = await requestCode(page, dev, "/");
    await enterCode(page, dev, since, `/orgs/riverside-${RUN}/events`);
    await expect(page.getByRole("heading", { name: "Welcome to Bridge, Dev" })).toBeVisible();
    await page.getByRole("link", { name: "Create my first event" }).click();
    await expect(page.getByRole("heading", { name: "Create an event" })).toBeVisible();
    organiser = page;
  });

  test("pausing closes the community at once, and starting again brings it back", async () => {
    await keeper.reload();
    await expect(keeper.getByText("Active", { exact: true })).toBeVisible();
    await keeper.getByRole("link", { name: "Pause" }).click();
    await keeper.getByLabel(/Type the community name/).fill(NAME);
    await keeper.getByLabel(/^Reason/).fill("Attendees complained.");
    await keeper.getByRole("button", { name: "Pause community" }).click();
    await expect(keeper.getByText("Paused", { exact: true })).toBeVisible();
    expect((await organiser.goto(`/orgs/riverside-${RUN}/events`))!.status()).toBe(404);
    await keeper.getByRole("button", { name: "Start again" }).click();
    await expect(keeper.getByText("Active", { exact: true })).toBeVisible();
    expect((await organiser.goto(`/orgs/riverside-${RUN}/events`))!.status()).toBe(200);
    for (const path of ["", "/requests", "/communities", "/communities/new"]) {
      await keeper.goto(`/keepers${path}`);
      expect(await sidewaysOverflow(keeper), `keepers${path}`).toBeLessThanOrEqual(1);
    }
  });
});
