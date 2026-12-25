import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BRAND, THEMES, iconSvg, keycloakCss, theme, themeCss, type Theme } from "@match-maker/brand";
import { renderInvitationEmail, renderLoginEmail, renderNotificationEmail } from "@match-maker/email";

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};

describe.each(Object.entries(THEMES) as Array<[string, Theme]>)("the %s theme", (_, { light, dark, icon }) => {
  it.each([["light", light], ...(dark ? [["dark", dark] as const] : [])] as const)("has readable text and visible inputs in %s mode", (_mode, p) => {
    const pairs: Array<[string, string, number]> = [
      ...[p.bg, p.surface, p.surface2].flatMap((on): Array<[string, string, number]> => [[p.text, on, 4.5], [p.muted, on, 4.5], [p.primary, on, 4.5]]),
      [p.danger, p.surface, 4.5], [p.success, p.surface, 4.5],
      [p.onPrimary, p.primary, 4.5], [p.onPrimary, p.primaryHover, 4.5],
      [p.onTint, p.tint, 4.5],
      [p.control, p.surface, 3],
    ];
    for (const [text, on, least] of pairs) expect(contrast(text, on), `${text} on ${on}`).toBeGreaterThanOrEqual(least);
  });

  it("has a clear app icon", () => {
    expect(contrast(icon.dots, icon.bg)).toBeGreaterThanOrEqual(3);
    expect(contrast(icon.bridge, icon.bg)).toBeGreaterThanOrEqual(3);
  });
});

describe("the brand", () => {
  it("defines every CSS variable the shared styles use", () => {
    const styles = readFileSync("apps/web/app/globals.css", "utf8");
    const defined = new Set([...`${themeCss(theme)}${styles}`.matchAll(/(--[\w-]+)\s*:/g)].map((match) => match[1]));
    const used = [...styles.matchAll(/var\((--[\w-]+)/g)].map((match) => match[1]).filter((name) => name !== "--font-body");
    expect(used.filter((name) => !defined.has(name))).toEqual([]);
  });

  it("is the only source of colours for icons and e-mails", () => {
    const mails = [
      renderLoginEmail({ name: "A", code: "123456", magicLinkUrl: "https://x.test", expiresInMinutes: 10 }),
      renderInvitationEmail({ name: "A", eventName: "E", organizationName: "O", eventUrl: "https://x.test" }),
      renderNotificationEmail({ recipientName: "A", eventName: "E", subject: "S", line: "L", action: "Go", link: "https://x.test" }),
    ];
    const known = new Set([...Object.values(theme.light), ...Object.values(theme.icon)]);
    for (const drawn of [iconSvg(theme), ...mails.map((mail) => mail.html)]) {
      expect((drawn.match(/#[0-9a-f]{6}\b/gi) ?? []).filter((value) => !known.has(value))).toEqual([]);
    }
    for (const mail of mails) expect(mail.html).toContain(BRAND.poweredBy);
  });

  it("has reached the Keycloak pages (run `npm run brand:keycloak`)", () => {
    expect(readFileSync("keycloak/themes/mr-bridge/login/resources/css/mr-bridge.css", "utf8")).toBe(keycloakCss(theme));
  });
});
