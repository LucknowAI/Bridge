import { BRAND } from "@match-maker/brand";
import { color, emailButton, emailHeading, emailNote, emailPage, emailText, escapeHtml } from "./layout";

/**
 * Login e-mail with both ways in: a button and a 6-digit code. Whichever is
 * used first consumes the challenge.
 */
export interface LoginEmailInput {
  name: string | null;
  code: string;
  /** Left out when the code is only to confirm an address, not to sign in. */
  magicLinkUrl?: string;
  /** Minutes until the code and link expire. */
  expiresInMinutes: number;
}

export function renderLoginEmail(input: LoginEmailInput): { subject: string; html: string; text: string } {
  const greeting = input.name ? `Hi ${input.name},` : "Hi,";
  const { magicLinkUrl } = input;
  const subject = `${input.code} is your ${BRAND.name} ${magicLinkUrl ? "login code" : "code"}`;
  const heading = magicLinkUrl ? `Sign in to ${BRAND.name}` : "Confirm your e-mail address";
  const how = magicLinkUrl ? "type this code, or press the button. Both expire" : "type this code to go on. It expires";
  const html = emailPage({
    title: subject,
    preview: `Your code is ${input.code}. It expires in ${input.expiresInMinutes} minutes.`,
    body: `${emailHeading(heading)}
<div style="color:${color.muted};margin-bottom:24px;">${escapeHtml(greeting)} ${how} in ${input.expiresInMinutes} minutes.</div>
<div style="background:${color.surface2};border-radius:${BRAND.radius.control}px;padding:18px 0;text-align:center;font-size:32px;line-height:1.3;font-weight:800;letter-spacing:6px;">${input.code.split("").join(" ")}</div>
${magicLinkUrl ? `${emailButton("Log In", magicLinkUrl)}\n` : ""}${emailNote("If you didn't request this, you can ignore this e-mail. Nobody can use it without the code.")}`,
  });
  const text = emailText([
    greeting,
    "",
    heading,
    "",
    `Your code: ${input.code}`,
    ...(magicLinkUrl ? ["", "Or open this link:", magicLinkUrl] : []),
    "",
    `Expires in ${input.expiresInMinutes} minutes.`,
    "If you didn't request this, you can safely ignore this e-mail.",
  ]);
  return { subject, html, text };
}
