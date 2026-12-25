/** A rush of sign-in codes waits its turn at the e-mail provider instead of failing. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const send = vi.hoisted(() => vi.fn());
vi.mock("resend", () => ({ Resend: class { emails = { send }; } }));

import { sendLoginEmail } from "@match-maker/email";

const code = { name: null, code: "123456", magicLinkUrl: "https://x.test", expiresInMinutes: 10 };
const tooMany = { data: null, error: { name: "rate_limit_exceeded", message: "Too many requests", statusCode: 429 } };

describe("sending at the provider's pace", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.stubEnv("RESEND_API_KEY", "test"); send.mockReset().mockResolvedValue({ data: { id: "1" }, error: null }); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

  it("spreads twenty codes asked for at once over a few seconds", async () => {
    const all = Promise.all(Array.from({ length: 20 }, (_, i) => sendLoginEmail(`p${i}@example.com`, code)));
    await vi.advanceTimersByTimeAsync(1_000);
    expect(send.mock.calls.length).toBeLessThanOrEqual(7);
    await vi.advanceTimersByTimeAsync(4_000);
    expect(await all).toHaveLength(20);
  });

  it("tries again after “too many”, and the person never notices", async () => {
    send.mockResolvedValueOnce(tooMany).mockResolvedValueOnce(tooMany);
    const sent = sendLoginEmail("asha@example.com", code);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await sent).toMatchObject({ delivered: true });
    expect(send).toHaveBeenCalledTimes(3);
  });

  it("does not repeat a refusal that a retry cannot help", async () => {
    for (const error of [{ name: "validation_error", message: "Invalid `to` field", statusCode: 422 }, { name: "daily_quota_exceeded", message: "You have reached your daily quota", statusCode: 429 }]) {
      send.mockReset().mockResolvedValue({ data: null, error });
      const failed = expect(sendLoginEmail("asha@example.com", code)).rejects.toThrow(error.message);
      await vi.advanceTimersByTimeAsync(10_000);
      await failed;
      expect(send).toHaveBeenCalledTimes(1);
    }
  });
});
