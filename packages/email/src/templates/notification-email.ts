import { emailButton, emailHeading, emailNote, emailPage, emailText, escapeHtml } from "./layout";

/** News about one person at the event, with one thing to do next. */
export interface NotificationEmailInput {
  recipientName: string;
  eventName: string;
  subject: string;
  line: string;
  action: string;
  link: string;
}

export function renderNotificationEmail(input: NotificationEmailInput): { subject: string; html: string; text: string } {
  const { recipientName, eventName, subject, line, action, link } = input;
  return {
    subject,
    text: emailText([`Hi ${recipientName},`, "", line, "", `${action}: ${link}`]),
    html: emailPage({
      title: subject,
      preview: line,
      body: `${emailHeading(subject)}
<p>Hi ${escapeHtml(recipientName)},</p>
<p>${escapeHtml(line)}</p>
${emailButton(action, link)}
${emailNote(`Event: ${eventName}`)}`,
    }),
  };
}
