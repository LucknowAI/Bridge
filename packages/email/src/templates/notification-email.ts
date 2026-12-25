import { emailButton, emailHeading, emailNote, emailPage, emailRunYourEvent, emailText, escapeHtml, textRunYourEvent, type RunYourEvent } from "./layout";

/** One piece of news, with one thing to do next. */
export interface NotificationEmailInput {
  recipientName: string | null;
  subject: string;
  /** Shown at the top; the subject when left out. */
  heading?: string;
  line: string;
  /** Someone's own words, shown as a quote. */
  quote?: string;
  action: string;
  link: string;
  /** Small print under the button. */
  note: string;
  runYourEvent?: RunYourEvent;
}

export function renderNotificationEmail(input: NotificationEmailInput): { subject: string; html: string; text: string } {
  const { subject, heading = subject, line, quote, action, link, note } = input;
  const hello = input.recipientName ? `Hi ${input.recipientName},` : "Hi,";
  return {
    subject,
    text: emailText([hello, "", line, ...(quote ? ["", `“${quote}”`] : []), "", `${action}: ${link}`, "", note, ...textRunYourEvent(input.runYourEvent)]),
    html: emailPage({
      title: subject,
      preview: line,
      body: `${emailHeading(heading)}
<p>${escapeHtml(hello)}</p>
<p>${escapeHtml(line)}</p>
${quote ? `<p>“${escapeHtml(quote)}”</p>\n` : ""}${emailButton(action, link)}
${emailNote(note)}${emailRunYourEvent(input.runYourEvent)}`,
    }),
  };
}
