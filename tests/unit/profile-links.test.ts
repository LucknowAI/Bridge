import { describe, expect, it } from "vitest";
import { parseProfileLink, validateProfileLink } from "@/src/domain/participant/profile-links";

describe("profile links", () => {
  it.each([
    ["linkedin.com/in/asha-k", "https://www.linkedin.com/in/asha-k"],
    ["https://in.linkedin.com/in/asha-k/?trk=1", "https://www.linkedin.com/in/asha-k"],
    ["asha-k", "https://www.linkedin.com/in/asha-k"],
  ])("accepts LinkedIn %s", (value, url) => expect(parseProfileLink("linkedinUrl", value)).toBe(url));

  it.each([
    "https://linkedin.com.evil.example/in/asha", "https://evil.example/linkedin.com/in/asha", "javascript:alert(1)",
    "https://www.linkedin.com/company/acme", "https://user@evil.example/in/asha", "https://linkedin.com/in/%E0%A4%A", "",
  ])("rejects LinkedIn %s", (value) => expect(parseProfileLink("linkedinUrl", value)).toBeNull());

  it("handles GitHub names and links", () => {
    expect(parseProfileLink("githubUrl", "@asha")).toBe("https://github.com/asha");
    expect(parseProfileLink("githubUrl", "https://github.com/asha/repo")).toBeNull();
  });

  it.each([
    ["asha.dev", "https://asha.dev/"], ["http://www.asha.co.in/work?x=1", "http://www.asha.co.in/work?x=1"], ["https://behance.net/asha", "https://behance.net/asha"],
  ])("accepts the portfolio %s", (value, url) => expect(parseProfileLink("portfolioUrl", value)).toBe(url));

  it.each(["javascript:alert(1)", "data:text/html,hi", "https://user:pass@evil.example", "http://127.0.0.1/admin", "localhost:3000", "my site", "n/a", `a.dev/${"x".repeat(400)}`])(
    "rejects the portfolio %s", (value) => expect(parseProfileLink("portfolioUrl", value)).toBeNull());

  it("lets an empty field through and names the field otherwise", () => {
    expect(validateProfileLink("linkedinUrl", "  ")).toBeNull();
    expect(() => validateProfileLink("linkedinUrl", "https://x.com/a")).toThrow(/LinkedIn profile/);
  });
});
