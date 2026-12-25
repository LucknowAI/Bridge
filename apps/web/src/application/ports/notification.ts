/** One delivered message: who it goes to and the page it links to. */
export interface NotificationTarget {
  recipientEmail: string;
  recipientName: string;
  otherName: string;
  eventName: string;
  /** Deep link to the interaction, e.g. the connection on the Connections page. */
  link: string;
}

/** An e-mail about the event itself. */
export interface EventMail {
  email: string;
  name: string | null;
  eventName: string;
  organizationName: string;
  /** Date and venue in words; empty when not known. */
  when: string;
  eventUrl: string;
}

export interface NotificationPort {
  invitation(input: EventMail): Promise<void>;
  /** To someone who has not finished their profile. */
  reminder(input: EventMail): Promise<void>;
  introRequested(input: NotificationTarget): Promise<void>;
  introAccepted(input: NotificationTarget): Promise<void>;
  locationRequested(input: NotificationTarget): Promise<void>;
  /** Asks someone to help run a community. */
  teamInvitation(input: { recipientEmail: string; recipientName: string | null; communityName: string; link: string }): Promise<void>;
  personReported(input: { recipientEmail: string; recipientName: string; eventName: string; link: string }): Promise<void>;
  locationAnswered(input: NotificationTarget & { zone: string | null }): Promise<void>;
}
