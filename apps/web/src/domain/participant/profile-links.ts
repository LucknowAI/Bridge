import { ValidationError } from "../shared/validation";

/**
 * LinkedIn and GitHub links people put on their profile. They are rendered as
 * links for other attendees, so only a profile on the real site is accepted
 * and it is rebuilt from its handle, never stored as typed.
 */
const SITES = {
  linkedinUrl: {
    label: "LinkedIn", host: /^(?:[a-z]{2,3}\.)?linkedin\.com$/i, path: /^\/in\/([^/]+)\/?$/,
    handle: /^[\p{L}\p{N}_-]{3,100}$/u, build: (handle: string) => `https://www.linkedin.com/in/${encodeURIComponent(handle)}`,
    example: "linkedin.com/in/your-name",
  },
  githubUrl: {
    label: "GitHub", host: /^github\.com$/i, path: /^\/([^/]+)\/?$/,
    handle: /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i, build: (handle: string) => `https://github.com/${handle}`,
    example: "github.com/your-name",
  },
} as const;

export type ProfileLinkKey = keyof typeof SITES;

/** The canonical profile URL for a link or a bare handle; null when it is not one. */
export function parseProfileLink(key: ProfileLinkKey, value: string): string | null {
  const site = SITES[key];
  const text = value.trim().replace(/^@/, "");
  let handle: string | undefined = text;
  if (/[/.:]/.test(text)) {
    try {
      const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
      if (!site.host.test(url.hostname.replace(/^www\./i, ""))) return null;
      handle = site.path.exec(url.pathname)?.[1];
      if (handle) handle = decodeURIComponent(handle);
    } catch {
      return null;
    }
  }
  return handle && site.handle.test(handle) ? site.build(handle) : null;
}

/** For the profile form: empty is fine, anything else must be a real profile link. */
export function validateProfileLink(key: ProfileLinkKey, value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  const url = parseProfileLink(key, value);
  if (!url) throw new ValidationError(key, `Enter your ${SITES[key].label} profile, for example ${SITES[key].example}`);
  return url;
}
