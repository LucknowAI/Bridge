/** Keycloak being slow or down must not be felt at an event: e-mail sign-in and every page go on without it. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isUserEnabled, resetCaches, subjectFor } from "@match-maker/auth";

const asha = { id: "11111111-2222-3333-4444-555555555555", email: "asha@example.com", name: "Asha" };
const NOW = 1_800_000_000_000;
const user = (sub: string) => ({ sub, email: `${sub}@example.com` });

describe("without Keycloak", () => {
  beforeEach(() => {
    resetCaches();
    vi.stubEnv("KEYCLOAK_ISSUER", "http://keycloak.test/realms/match-maker");
    vi.stubEnv("KEYCLOAK_CLIENT_ID", "web");
    vi.stubEnv("KEYCLOAK_CLIENT_SECRET", "secret");
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.useRealTimers(); resetCaches(); });

  it("signs someone in with an id of our own when it is down", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("connection refused"); }));
    expect(await subjectFor(asha, NOW)).toBe(`attendee:${asha.id}`);
  });

  it("finds out later, by the address, that someone who came in that way was disabled", async () => {
    const session = { sub: `attendee:${asha.id}`, email: asha.email };
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("connection refused"); }));
    expect(await isUserEnabled(session, NOW)).toBe(true);
    const keycloakSays = (users: unknown[]) => vi.stubGlobal("fetch", vi.fn(async (url: string) => new Response(JSON.stringify(
      url.includes("openid-configuration") ? { token_endpoint: "http://keycloak.test/token", jwks_uri: "http://keycloak.test/jwks", authorization_endpoint: "http://keycloak.test/a", end_session_endpoint: "http://keycloak.test/e", userinfo_endpoint: "http://keycloak.test/u" }
        : url.includes("/users?email=asha") ? users : { access_token: "t", expires_in: 300 }))));
    keycloakSays([{ id: "kc", enabled: false }]);
    expect(await isUserEnabled(session, NOW + 31_000)).toBe(false);
    // Someone Keycloak never met is not disabled.
    resetCaches();
    keycloakSays([]);
    expect(await isUserEnabled(session, NOW)).toBe(true);
  });

  it("waits a moment for the first page only, not for every page", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    const first = isUserEnabled(user("kc-user"), NOW);
    await vi.advanceTimersByTimeAsync(2_500);
    expect(await first).toBe(true);
    const calls = vi.mocked(fetch).mock.calls.length;
    expect(await isUserEnabled(user("kc-user"), NOW + 5_000)).toBe(true);
    expect(await isUserEnabled(user("kc-other"), NOW + 10_000)).toBe(true);
    expect(vi.mocked(fetch).mock.calls.length).toBe(calls);
  });

  it("answers someone already known at once, and renews the answer behind the page", async () => {
    const answer = (enabled: boolean) => vi.fn(async (url: string) => new Response(JSON.stringify(
      url.includes("openid-configuration") ? { token_endpoint: "http://keycloak.test/token", jwks_uri: "x", authorization_endpoint: "http://keycloak.test/a", end_session_endpoint: "http://keycloak.test/e", userinfo_endpoint: "http://keycloak.test/u" }
        : url.includes("/users/") ? { enabled } : { access_token: "t", expires_in: 300 })));
    vi.stubGlobal("fetch", answer(true));
    expect(await isUserEnabled(user("kc-user"), NOW)).toBe(true);
    // Eleven minutes on, Keycloak hangs: the page does not wait for it.
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    const quick = await Promise.race([isUserEnabled(user("kc-user"), NOW + 660_000), new Promise((resolve) => setTimeout(() => resolve("waited"), 50))]);
    expect(quick).toBe(true);
    // Disabled in Keycloak meanwhile: out as soon as it answers again.
    resetCaches();
    vi.stubGlobal("fetch", answer(true));
    await isUserEnabled(user("kc-user"), NOW);
    vi.stubGlobal("fetch", answer(false));
    await isUserEnabled(user("kc-user"), NOW + 660_000);
    await vi.waitFor(async () => expect(await isUserEnabled(user("kc-user"), NOW + 660_001)).toBe(false));
  });

  it("asks again after a while, and then a disabled account is out", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("connection refused"); }));
    expect(await isUserEnabled(user("kc-user"), NOW)).toBe(true);
    vi.stubGlobal("fetch", vi.fn(async (url: string) => new Response(JSON.stringify(
      url.includes("openid-configuration") ? { token_endpoint: "http://keycloak.test/token", jwks_uri: "http://keycloak.test/jwks", authorization_endpoint: "http://keycloak.test/a", end_session_endpoint: "http://keycloak.test/e", userinfo_endpoint: "http://keycloak.test/u" }
        : url.includes("/users/") ? { enabled: false } : { access_token: "t", expires_in: 300 }))));
    expect(await isUserEnabled(user("kc-user"), NOW + 31_000)).toBe(false);
  });
});
