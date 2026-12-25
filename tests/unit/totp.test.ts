import { beforeAll, describe, expect, it } from "vitest";
import { matchTotp, newTotpSecret, sealSession, sealStored, totpCode, totpUri, unsealSession, unsealStored } from "@match-maker/auth";
import { KEEPER_HOURS, secondStepHolds } from "@/src/domain/shared/keeper-session";

beforeAll(() => { process.env.SESSION_SECRET = "test-session-secret-that-is-definitely-long-enough"; });

/** "12345678901234567890" in base32: the secret of the RFC 6238 test table. */
const RFC_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

describe("authenticator codes", () => {
  it.each([[59, "287082"], [1111111109, "081804"], [1111111111, "050471"], [1234567890, "005924"], [2000000000, "279037"]])(
    "agrees with the standard at %i seconds", (seconds, code) => {
      expect(totpCode(RFC_SECRET, Math.floor(seconds / 30))).toBe(code);
      expect(matchTotp(RFC_SECRET, code, seconds * 1000)).toBe(Math.floor(seconds / 30));
    });

  it("allows a phone clock half a minute off, and no more", () => {
    const now = 1_800_000_000_000;
    const step = now / 1000 / 30;
    for (const off of [-1, 0, 1]) expect(matchTotp(RFC_SECRET, totpCode(RFC_SECRET, step + off), now)).toBe(step + off);
    for (const off of [-2, 2]) expect(matchTotp(RFC_SECRET, totpCode(RFC_SECRET, step + off), now)).toBeNull();
  });

  it.each(["", "12345", "abcdef", "1234567", "12 456"])("refuses “%s”", (code) => expect(matchTotp(RFC_SECRET, code)).toBeNull());

  it("makes a fresh secret an app can read", () => {
    const secret = newTotpSecret();
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    expect(newTotpSecret()).not.toBe(secret);
    expect(totpUri(secret, "asha@example.com", "Bridge")).toBe(`otpauth://totp/Bridge:asha%40example.com?secret=${secret}&issuer=Bridge&digits=6&period=30`);
  });

  it("is stored encrypted, and cannot be mistaken for a session", async () => {
    const sealed = await sealStored(RFC_SECRET);
    expect(sealed).not.toContain(RFC_SECRET);
    expect(await unsealStored(sealed)).toBe(RFC_SECRET);
    expect(await unsealSession(sealed)).toBeNull();
    expect(await unsealStored(await sealSession({ sub: "s", email: "a@example.com", name: null, attendeeId: "a", method: "email" }))).toBeNull();
  });
});

describe("how long the second step holds", () => {
  const now = Date.parse("2026-12-25T12:00:00Z");
  const hoursAgo = (hours: number) => Math.floor((now - hours * 3600_000) / 1000);
  const setUp = new Date(now - 100 * 3600_000);

  it("lasts for a working day, then asks again", () => {
    expect(secondStepHolds(hoursAgo(1), setUp, now)).toBe(true);
    expect(secondStepHolds(hoursAgo(KEEPER_HOURS + 1), setUp, now)).toBe(false);
  });

  it("never counts without the app, before it was set up again, or from the future", () => {
    expect(secondStepHolds(undefined, setUp, now)).toBe(false);
    expect(secondStepHolds(hoursAgo(1), null, now)).toBe(false);
    expect(secondStepHolds(hoursAgo(3), new Date(now - 2 * 3600_000), now)).toBe(false);
    expect(secondStepHolds(hoursAgo(-5), setUp, now)).toBe(false);
  });
});
