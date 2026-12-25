import { BRAND } from "@match-maker/brand";
import { emailButton, emailHeading, emailNote, emailPage, emailRunYourEvent, emailText, escapeHtml, textRunYourEvent, type RunYourEvent } from "./layout";

/** About one event, to someone on its list. */
export interface EventEmailInput {
  name: string | null;
  eventName: string;
  organizationName: string;
  /** Date and venue in words; empty when not known. */
  when: string;
  /** The event page, where the attendee signs in. */
  eventUrl: string;
  runYourEvent?: RunYourEvent;
}

const IGNORE = "If you did not expect this, you can ignore this e-mail.";
const greet = (name: string | null) => name ? `Hi ${name},` : "Hi,";

/** The invitation everyone on an event's list gets. */
export function renderInvitationEmail(input: EventEmailInput): { subject: string; html: string; text: string } {
  const next = "Answer five quick questions and see who you should meet.";
  return {
    subject: `You're invited to ${input.eventName} on ${BRAND.name}`,
    text: emailText([greet(input.name), "", `${input.organizationName} added you to ${input.eventName}. ${next}`, ...(input.when ? ["", input.when] : []), "", input.eventUrl, "", IGNORE, ...textRunYourEvent(input.runYourEvent)]),
    html: emailPage({
      title: input.eventName,
      preview: `${input.organizationName} added you to ${input.eventName}.`,
      body: `${emailHeading(input.eventName)}
<p>${escapeHtml(greet(input.name))}</p>
<p><strong>${escapeHtml(input.organizationName)}</strong> added you to <strong>${escapeHtml(input.eventName)}</strong>. ${next}</p>
${input.when ? `<p>${escapeHtml(input.when)}</p>\n` : ""}${emailButton("See who to meet", input.eventUrl)}
${emailNote(`Sign in with this e-mail address. ${IGNORE}`)}${emailRunYourEvent(input.runYourEvent)}`,
    }),
  };
}

/** To someone who knows about the event but has not finished their profile. */
export function renderReminderEmail(input: EventEmailInput): { subject: string; html: string; text: string } {
  const line = `Finish your profile for ${input.eventName}, so we can find the right people for you.`;
  return {
    subject: `Five quick questions before ${input.eventName}`,
    text: emailText([greet(input.name), "", line, ...(input.when ? ["", input.when] : []), "", input.eventUrl, "", IGNORE]),
    html: emailPage({
      title: input.eventName,
      preview: line,
      body: `${emailHeading("Five questions to go")}
<p>${escapeHtml(greet(input.name))}</p>
<p>${escapeHtml(line)}</p>
${input.when ? `<p>${escapeHtml(input.when)}</p>\n` : ""}${emailButton("Finish my profile", input.eventUrl)}
${emailNote(`Sign in with this e-mail address. ${IGNORE}`)}`,
    }),
  };
}
