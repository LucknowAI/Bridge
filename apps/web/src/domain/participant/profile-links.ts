import { LIMITS, ValidationError } from "../shared/validation";

/**
 * The links people put on their profile. They are rendered as links for other
 * attendees, so each is checked and rebuilt, never stored as typed. LinkedIn
 * and GitHub must be a profile on the real site; a portfolio may be any
 * public web address.
 *
 * The forms, the person card and the checks all go through this list.
 */
const SITES = {
  linkedinUrl: {
    host: /^(?:[a-z]{2,3}\.)?linkedin\.com$/i, path: /^\/in\/([^/]+)\/?$/,
    handle: /^[\p{L}\p{N}_-]{3,100}$/u, build: (handle: string) => `https://www.linkedin.com/in/${encodeURIComponent(handle)}`,
  },
  githubUrl: {
    host: /^github\.com$/i, path: /^\/([^/]+)\/?$/,
    handle: /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i, build: (handle: string) => `https://github.com/${handle}`,
  },
} as const;

export const PROFILE_LINKS = [
  { key: "linkedinUrl", label: "LinkedIn", example: "linkedin.com/in/your-name", wrong: "Enter your LinkedIn profile, for example linkedin.com/in/your-name" },
  { key: "githubUrl", label: "GitHub", example: "github.com/your-name", wrong: "Enter your GitHub profile, for example github.com/your-name" },
  { key: "portfolioUrl", label: "Portfolio", example: "your-site.com", wrong: "Enter a web address, for example your-site.com" },
] as const;

export type ProfileLinkKey = (typeof PROFILE_LINKS)[number]["key"];
export type ProfileLinks = Record<ProfileLinkKey, string | null>;

/** Just the links of anything that has them, with null for the missing ones. */
export function linksOf(source: Partial<ProfileLinks> | null | undefined): ProfileLinks {
  return Object.fromEntries(PROFILE_LINKS.map(({ key }) => [key, source?.[key] ?? null])) as ProfileLinks;
}

/** The canonical URL for a link or, for LinkedIn and GitHub, a bare handle; null when it is not one. */
export function parseProfileLink(key: ProfileLinkKey, value: string): string | null {
  const text = value.trim().replace(/^@/, "");
  if (key === "portfolioUrl") return parseWebAddress(text);
  const site = SITES[key];
  let handle: string | undefined = text;
  if (/[/.:]/.test(text)) {
    try {
      const url = toUrl(text);
      if (!site.host.test(url.hostname.replace(/^www\./i, ""))) return null;
      handle = site.path.exec(url.pathname)?.[1];
      if (handle) handle = decodeURIComponent(handle);
    } catch {
      return null;
    }
  }
  return handle && site.handle.test(handle) ? site.build(handle) : null;
}

/** A public http(s) address on a named host: no scripts, no user names, no bare numbers. */
function parseWebAddress(text: string): string | null {
  try {
    const url = toUrl(text);
    const named = /^(?:[\p{L}\p{N}_-]+\.)+[\p{L}][\p{L}\p{N}-]+$/u.test(url.hostname);
    if (!/^https?:$/.test(url.protocol) || !named || url.username || url.password || url.href.length > LIMITS.link) return null;
    return url.href;
  } catch {
    return null;
  }
}

const toUrl = (text: string) => new URL(/^[a-z][a-z\d+.-]*:(?!\d)/i.test(text) ? text : `https://${text}`);

/** For the profile form: empty is fine, anything else must be a real link. */
export function validateProfileLink(key: ProfileLinkKey, value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  const url = parseProfileLink(key, value);
  if (!url) throw new ValidationError(key, PROFILE_LINKS.find((link) => link.key === key)!.wrong);
  return url;
}
