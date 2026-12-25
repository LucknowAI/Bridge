import { BRAND } from "@match-maker/brand";
import { Resend } from "resend";
import { renderLoginEmail, type LoginEmailInput } from "./templates/login-email";

let client: Resend | null = null;

function getClient(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return null;
  if (!client) client = new Resend(apiKey);
  return client;
}

function getFromAddress(): string {
  return process.env.EMAIL_FROM || `${BRAND.name} <onboarding@resend.dev>`;
}

/** Resend takes 10 a second for the whole account; web and worker share it. */
const PER_SECOND = 5;
/** A sign-in code is worth a short wait, but nobody waits longer than this for it. */
const TRIES = 4;
let nextSlot = 0;

/**
 * Sends one e-mail at a pace the provider accepts, and tries again when it
 * still answers "too many". A room full of people asking for a code together
 * waits a moment longer instead of seeing an error.
 */
async function deliver(resend: Resend, message: { from: string; to: string[]; subject: string; html: string; text: string }): Promise<{ id: string | null }> {
  for (let attempt = 1; ; attempt++) {
    const now = Date.now();
    const slot = Math.max(now, nextSlot);
    nextSlot = slot + 1000 / PER_SECOND;
    if (slot > now) await new Promise((resolve) => setTimeout(resolve, slot - now));
    const { data, error } = await resend.emails.send(message);
    if (!error) return { id: data?.id ?? null };
    if (!isTooMany(error) || attempt >= TRIES) throw new Error(error.message);
    await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** (attempt - 1) + Math.random() * 300));
  }
}

/** Too many this second; not a used-up daily or monthly quota, which a retry cannot help. */
const isTooMany = (error: { name?: string; message?: string; statusCode?: number | null }) =>
  !/quota/i.test(`${error.name} ${error.message}`) && (error.statusCode === 429 || error.name === "rate_limit_exceeded" || /too many requests/i.test(error.message ?? ""));

export interface SendResult {
  /** False when the message was logged locally instead of actually sent. */
  delivered: boolean;
  id: string | null;
}

/**
 * Send the login e-mail carrying the code and the magic link.
 *
 * With no RESEND_API_KEY configured, the message is printed to the server log
 * instead — but only when EMAIL_DEV_FALLBACK is explicitly enabled. That keeps
 * `docker compose up` usable without a Resend account, while making it
 * impossible to deploy something that silently fails to deliver logins.
 *
 * The opt-in is a dedicated flag rather than a NODE_ENV check because a
 * container is built with NODE_ENV=production everywhere, local included.
 */
export async function sendLoginEmail(
  to: string,
  input: LoginEmailInput
): Promise<SendResult> {
  const { subject, html, text } = renderLoginEmail(input);
  const resend = getClient();

  if (!resend) {
    if (process.env.EMAIL_DEV_FALLBACK !== "true") {
      throw new Error(
        "RESEND_API_KEY is not set. Refusing to start a login flow that cannot " +
          "deliver its e-mail. Set EMAIL_DEV_FALLBACK=true to log it instead (local only)."
      );
    }
    console.warn(
      [
        "",
        "─".repeat(64),
        "  RESEND_API_KEY not set — login e-mail NOT sent.",
        `  To:    ${to}`,
        `  Code:  ${input.code}`,
        ...(input.magicLinkUrl ? [`  Link:  ${input.magicLinkUrl}`] : []),
        "─".repeat(64),
        "",
      ].join("\n")
    );
    return { delivered: false, id: null };
  }

  return { delivered: true, ...await deliver(resend, { from: getFromAddress(), to: [to], subject, html, text }) };
}

export async function sendNotificationEmail(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<SendResult> {
  const resend = getClient();
  if (!resend) {
    if (process.env.EMAIL_DEV_FALLBACK !== "true") {
      throw new Error("RESEND_API_KEY is not set; notification delivery is disabled.");
    }
    console.info(`[email:dev] ${input.subject} -> ${input.to}\n${input.text}`);
    return { delivered: false, id: null };
  }
  const { to, ...message } = input;
  return { delivered: true, ...await deliver(resend, { from: getFromAddress(), to: [to], ...message }) };
}
