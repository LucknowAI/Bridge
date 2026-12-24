import { BRAND } from "@match-maker/brand";
import { color, emailButton, emailHeading, emailNote, emailPage, emailText, escapeHtml } from "./layout";

/**
 * Login e-mail with both ways in: a button and a 6-digit code. Whichever is
 * used first consumes the challenge.
 */
export interface LoginEmailInput {
  name: string | null;
  code: string;
  magicLinkUrl: string;
  /** Minutes until the code and link expire. */
  expiresInMinutes: number;
}

export function renderLoginEmail(input: LoginEmailInput): { subject: string; html: string; text: string } {
  const greeting = input.name ? `Hi ${input.name},` : "Hi,";
  const subject = `${input.code} is your ${BRAND.name} login code`;
  const html = emailPage({
    title: subject,
    preview: `Your login code is ${input.code}. It expires in ${input.expiresInMinutes} minutes.`,
    body: `${emailHeading(`Sign in to ${BRAND.name}`)}
<div style="color:${color.muted};margin-bottom:24px;">${escapeHtml(greeting)} type this code, or press the button. Both expire in ${input.expiresInMinutes} minutes.</div>
<div style="background:${color.surface2};border-radius:${BRAND.radius.control}px;padding:18px 0;text-align:center;font-size:32px;line-height:1.3;font-weight:800;letter-spacing:6px;">${input.code.split("").join(" ")}</div>
${emailButton("Log In", input.magicLinkUrl)}
${emailNote("If you didn't request this, you can ignore this e-mail. Nobody can sign in without it.")}`,
  });
  const text = emailText([
    greeting,
    "",
    `Sign in to ${BRAND.name} using either option below.`,
    "",
    `Your login code: ${input.code}`,
    "",
    "Or open this link:",
    input.magicLinkUrl,
    "",
    `Both expire in ${input.expiresInMinutes} minutes.`,
    "If you didn't request this, you can safely ignore this e-mail.",
  ]);
  return { subject, html, text };
}
