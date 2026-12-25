import { BRAND } from "@match-maker/brand";
import { renderInvitationEmail, renderNotificationEmail, renderReminderEmail, sendNotificationEmail } from "@match-maker/email";
import type { CommunityMail, EventMail, NotificationPort, NotificationTarget } from "../../application/ports/notification";

export class RealtimeNotifier implements NotificationPort {
  async invitation(input: EventMail): Promise<void> {
    await sendNotificationEmail({ to: input.email, ...renderInvitationEmail({ ...input, runYourEvent: runYourEvent() }) });
  }

  async reminder(input: EventMail): Promise<void> {
    await sendNotificationEmail({ to: input.email, ...renderReminderEmail(input) });
  }

  introRequested(input: NotificationTarget): Promise<void> {
    return send(input, `${input.otherName} would like to meet at ${input.eventName}`, `${input.otherName} would like to meet you. Accept if you would like to meet them too.`, "Respond", runYourEvent());
  }

  introAccepted(input: NotificationTarget): Promise<void> {
    return send(input, `${input.otherName} accepted your introduction`, `${input.otherName} said yes. Open Connections to find each other at the venue.`, "Open Connections");
  }

  locationRequested(input: NotificationTarget): Promise<void> {
    return send(input, `${input.otherName} is asking where you are`, `${input.otherName} would like to find you at ${input.eventName}. Sharing your venue zone is up to you.`, "Reply");
  }

  async community(input: CommunityMail): Promise<void> {
    await sendNotificationEmail({ to: input.recipientEmail, ...renderNotificationEmail({ ...input, ...communityMail(input) }) });
  }

  personReported(input: { recipientEmail: string; recipientName: string; eventName: string; link: string }): Promise<void> {
    return send(input, `Someone was reported at ${input.eventName}`, "An attendee asked you to look at another attendee. We do not say who asked. Please read it soon.", "Read the report");
  }

  teamReported(input: Parameters<NotificationPort["teamReported"]>[0]): Promise<void> {
    return send(input, `The organiser of ${input.eventName} was reported`, `An attendee reported ${input.reportedName}, and nobody else runs this event, so it comes to you. They wrote: “${input.words}”`, "Open the community");
  }

  locationAnswered(input: NotificationTarget & { zone: string | null }): Promise<void> {
    const text = input.zone ? `${input.otherName} is at ${input.zone}.` : `${input.otherName} would rather not share their location right now.`;
    return send(input, input.zone ? `${input.otherName} is at ${input.zone}` : `${input.otherName} replied to your location request`, text, "Open connections");
  }
}

async function send(input: Omit<NotificationTarget, "otherName">, subject: string, line: string, action: string, invite?: { label: string; href: string }): Promise<void> {
  await sendNotificationEmail({ to: input.recipientEmail, ...renderNotificationEmail({ ...input, subject, line, action, note: `Event: ${input.eventName}`, runYourEvent: invite }) });
}

const runYourEvent = () => ({ label: BRAND.runYourEvent, href: `${(process.env.APP_BASE_URL || "").replace(/\/$/, "")}/join` });

/** The words of every e-mail about a community. */
function communityMail({ about, communityName, words }: CommunityMail): { subject: string; heading: string; line: string; quote?: string; action: string; note: string } {
  const ignore = "If you did not expect this, you can ignore this e-mail.";
  switch (about) {
    case "team.invited": return {
      subject: `Join the ${communityName} team on ${BRAND.name}`, heading: `Help run ${communityName}`,
      line: `You are invited to help run events for ${communityName}. Sign in with this e-mail address to start.`, action: "Join the team", note: ignore,
    };
    case "community.ready": return {
      subject: `${communityName} is ready on ${BRAND.name}`, heading: "You are in",
      line: `${communityName} can now run events on ${BRAND.name}. Sign in with this e-mail address to start.`, action: "Create my first event", note: ignore,
    };
    case "community.paused": return {
      subject: `${communityName} is paused on ${BRAND.name}`, heading: `${communityName} is paused`,
      line: "Your team cannot use Bridge for now, and your events are hidden. Nothing is deleted. The Bridge team wrote:", quote: words,
      action: `Go to ${BRAND.name}`, note: BRAND.contactEmail ? `Write to ${BRAND.contactEmail} to talk to us.` : "We will tell you when it starts again.",
    };
    case "join.received": return {
      subject: `${communityName} wants to join ${BRAND.name}`, heading: "New request to join",
      line: `${words} asked to run events for ${communityName}.`, action: "Review the request", note: "Sent to every Bridge Keeper.",
    };
    case "join.declined": return {
      subject: `About your request to join ${BRAND.name}`, heading: "Not this time",
      line: `Thank you for asking about ${communityName}. The Bridge team wrote:`, quote: words, action: "Ask again", note: "You can ask again any time.",
    };
  }
}
