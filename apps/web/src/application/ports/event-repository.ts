import type { OrganizerRoles } from "../../domain/shared/organizer-permissions";

export interface EventRecord {
  id: string;
  organization_id: string;
  organization_name: string;
  organization_slug: string;
  name: string;
  slug: string;
  description: string | null;
  status: "draft" | "open" | "closed";
  intents: string[];
  zones: string[];
  created_at: Date;
  starts_at: Date | null;
  ends_at: Date | null;
  venue: string | null;
  /** Where the event takes place; its times are entered and shown in this zone. */
  time_zone: string;
}

/** An event with how far it has come, for a list of events. */
export interface EventSummary extends EventRecord {
  people: number;
  agreed: number;
}

export type AttendedEvent = Pick<EventRecord, "name" | "slug" | "status" | "starts_at" | "ends_at" | "venue" | "time_zone">;

/** What an organizer can set on an event; a field left undefined keeps its value. */
export interface EventDetails {
  name?: string;
  description?: string | null;
  startsAt?: Date | null;
  endsAt?: Date | null;
  venue?: string | null;
  intents?: string[];
  zones?: string[];
}

export interface RosterAttendeeInput {
  name: string | null;
  email: string;
  phone: string | null;
  about_me: string | null;
  designation: string | null;
  domain: string | null;
  self_description: string | null;
  years_of_experience: number | null;
  most_impressive_build: string | null;
  linkedin_url?: string | null;
  github_url?: string | null;
  portfolio_url?: string | null;
}

/** One person on an event's list, with how far they have come. */
export interface RosterPerson {
  id: string;
  name: string | null;
  email: string;
  phone: string | null;
  designation: string | null;
  added_at: Date;
  invite_queued_at: Date | null;
  invited_at: Date | null;
  invite_count: number;
  invite_error: string | null;
  reminded_at: Date | null;
  claimed_at: Date | null;
  profile_updated_at: Date | null;
  revoked_at: Date | null;
}

export interface RosterImportResult {
  created: number;
  attached: number;
  alreadyOnRoster: number;
  keptExisting: number;
  phoneConflicts: number;
  /** People who left this event and had their details deleted; not added again. */
  optedOut: number;
}

export interface EventRepository {
  findBySlug(organizationSlug: string, eventSlug: string): Promise<EventRecord | null>;
  findByEventSlug(eventSlug: string): Promise<EventRecord | null>;
  /** The events someone attends: open ones first, the soonest at the top. */
  listForAttendee(attendeeId: string): Promise<AttendedEvent[]>;
  /** The communities someone runs events for. */
  organizationsOf(attendeeId: string): Promise<Array<{ slug: string; name: string }>>;
  findOrganization(slug: string): Promise<{ id: string; name: string; slug: string } | null>;
  /** With viewerId, only the events that person may open. */
  listForOrganization(organizationSlug: string, viewerId?: string): Promise<EventSummary[]>;
  organizerRoles(eventId: string, attendeeId: string): Promise<OrganizerRoles>;
  hasOrganizationAccess(organizationSlug: string, attendeeId: string): Promise<boolean>;
  isOrganizer(eventId: string, attendeeId: string): Promise<boolean>;
  /** Fails with code 23505 when the slug is taken. */
  create(input: EventDetails & { organizationId: string; organizerId: string; name: string; slug: string; timeZone?: string }): Promise<EventRecord>;
  /** Callers check the organizer's role first (see authorizeOrganizer). */
  update(eventId: string, details: EventDetails): Promise<EventRecord | null>;
  setStatus(eventId: string, status: EventRecord["status"]): Promise<void>;
  roster(eventId: string): Promise<RosterPerson[]>;
  rosterPerson(eventId: string, by: { id: string } | { email: string }): Promise<RosterPerson | null>;
  /** Before an import: how many of these are on the list already, and how many left and do not want to be. */
  checkEmails(eventId: string, emails: string[]): Promise<{ onList: number; optedOut: number }>;
  /** Someone who left asked, in person, to be let back on the list. */
  clearOptOut(eventId: string, email: string): Promise<void>;
  /** Corrects the address of someone who never signed in; an existing account is never changed. */
  correctEmail(eventId: string, attendeeId: string, email: string): Promise<{ id: string } | "signed in" | "on the list">;
  attachRoster(eventId: string, attendeeIds: string[]): Promise<number>;
  participantIds(eventId: string): Promise<string[]>;
  importRoster(eventId: string, records: RosterAttendeeInput[]): Promise<RosterImportResult>;
  analytics(eventId: string): Promise<{
    roster: number; notInvited: number; inviteFailed: number; invited: number; claimed: number; profiles: number; removed: number;
    matches: number; pendingIntros: number; acceptedIntros: number;
    /** Requests ever made, whatever the answer. */
    asked: number;
    /** What people with a profile came for, most common first. */
    goals: Array<{ intent: string; count: number }>;
  }>;
  /** Hands invitations to the worker, for one person or everyone never invited. Returns how many. */
  queueInvitations(eventId: string, attendeeId: string | null, resendAfterMinutes: number): Promise<number>;
  /** People told about the event who have not finished a profile, and may be reminded now. */
  countToRemind(eventId: string, everyHours: number): Promise<number>;
  queueReminders(eventId: string, everyHours: number): Promise<number>;
  markClaimed(eventId: string, attendeeId: string): Promise<void>;
  setRevoked(eventId: string, attendeeId: string, revoked: boolean): Promise<boolean>;
  rosterState(eventId: string, attendeeId: string): Promise<"active" | "revoked" | null>;
}
