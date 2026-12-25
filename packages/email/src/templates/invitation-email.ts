import { BRAND } from "@match-maker/brand";
import { emailButton, emailHeading, emailNote, emailPage, emailText, escapeHtml } from "./layout";

/** The invitation an organizer sends to everyone on an event roster. */
export interface InvitationEmailInput {
  name: string | null;
  eventName: string;
  organizationName: string;
  /** The event page, where the attendee signs in and claims the invitation. */
  eventUrl: string;
}

export function renderInvitationEmail(input: InvitationEmailInput): { subject: string; html: string; text: string } {
  const greeting = input.name ? `Hi ${input.name},` : "Hi,";
  const next = "Sign in with this e-mail address to claim your invitation, complete your profile, and see who you should meet.";
  const ignore = "If you did not expect this, you can ignore this e-mail.";
  return {
    subject: `You're invited to ${input.eventName} on ${BRAND.name}`,
    text: emailText([greeting, "", `${input.organizationName} added you to ${input.eventName}. ${next}`, "", input.eventUrl, "", ignore]),
    html: emailPage({
      title: input.eventName,
      preview: `${input.organizationName} added you to ${input.eventName}.`,
      body: `${emailHeading(input.eventName)}
<p>${escapeHtml(greeting)}</p>
<p><strong>${escapeHtml(input.organizationName)}</strong> added you to <strong>${escapeHtml(input.eventName)}</strong>. ${next}</p>
${emailButton("Claim your invitation", input.eventUrl)}
${emailNote(ignore)}`,
    }),
  };
}
