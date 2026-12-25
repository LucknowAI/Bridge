import { BRAND } from "@match-maker/brand";
import { renderInvitationEmail, renderNotificationEmail, renderReminderEmail, sendNotificationEmail } from "@match-maker/email";
import type { EventMail, NotificationPort, NotificationTarget } from "../../application/ports/notification";

export class RealtimeNotifier implements NotificationPort {
  async invitation(input: EventMail): Promise<void> {
    await sendNotificationEmail({ to: input.email, ...renderInvitationEmail(input) });
  }

  async reminder(input: EventMail): Promise<void> {
    await sendNotificationEmail({ to: input.email, ...renderReminderEmail(input) });
  }

  introRequested(input: NotificationTarget): Promise<void> {
    return send(input, `${input.otherName} would like to meet at ${input.eventName}`, `${input.otherName} would like to meet you. Accept if you would like to meet them too.`, "Respond");
  }

  introAccepted(input: NotificationTarget): Promise<void> {
    return send(input, `${input.otherName} accepted your introduction`, `${input.otherName} said yes. Open Connections to find each other at the venue.`, "Open Connections");
  }

  locationRequested(input: NotificationTarget): Promise<void> {
    return send(input, `${input.otherName} is asking where you are`, `${input.otherName} would like to find you at ${input.eventName}. Sharing your venue zone is up to you.`, "Reply");
  }

  async teamInvitation(input: { recipientEmail: string; recipientName: string | null; communityName: string; link: string }): Promise<void> {
    await sendNotificationEmail({ to: input.recipientEmail, ...renderNotificationEmail({
      recipientName: input.recipientName, subject: `Join the ${input.communityName} team on ${BRAND.name}`, heading: `Help run ${input.communityName}`,
      line: `You are invited to help run events for ${input.communityName}. Sign in with this e-mail address to start.`,
      action: "Join the team", link: input.link, note: "If you did not expect this, you can ignore this e-mail.",
    }) });
  }

  personReported(input: { recipientEmail: string; recipientName: string; eventName: string; link: string }): Promise<void> {
    return send(input, `Someone was reported at ${input.eventName}`, "An attendee asked you to look at another attendee. We do not say who asked. Please read it soon.", "Read the report");
  }

  locationAnswered(input: NotificationTarget & { zone: string | null }): Promise<void> {
    const text = input.zone ? `${input.otherName} is at ${input.zone}.` : `${input.otherName} would rather not share their location right now.`;
    return send(input, input.zone ? `${input.otherName} is at ${input.zone}` : `${input.otherName} replied to your location request`, text, "Open connections");
  }
}

async function send(input: Omit<NotificationTarget, "otherName">, subject: string, line: string, action: string): Promise<void> {
  await sendNotificationEmail({ to: input.recipientEmail, ...renderNotificationEmail({ ...input, subject, line, action, note: `Event: ${input.eventName}` }) });
}
