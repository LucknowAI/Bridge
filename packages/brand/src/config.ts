import type { ThemeName } from "./themes";

/**
 * Everything that makes the product look and sound like itself. Change a value
 * here and rebuild: pages, icons and e-mails all follow. After changing the
 * theme, also run `npm run brand:keycloak`.
 */
export const BRAND = {
  name: "Bridge",
  tagline: "Know who to meet at your event",
  pageTitle: "Meet the right people at your event",
  description: "Bridge shows you who is worth meeting at your event, why, and how to start the conversation.",
  poweredBy: "Powered by UPAI Labs Foundation",
  /** The button organisers press to join, the same words everywhere. */
  runYourEvent: "Run your event on Bridge",
  /** Who runs the service, named in the Privacy Policy and Terms. */
  company: "UPAI Labs Foundation",
  /** Where people write about their data or for help. Set it before real people use the service. */
  contactEmail: "",
  /** One of the themes in themes.ts. */
  theme: "emerald" as ThemeName,
  /** Corner sizes in pixels. */
  radius: { card: 20, button: 14, control: 10 },
};
