import { events, query } from "@match-maker/db";
import type { EventDetails, EventRecord, EventRepository } from "../../application/ports/event-repository";

export class PostgresEventRepository implements EventRepository {
  findBySlug(organizationSlug: string, eventSlug: string) {
    return events.findBySlug(organizationSlug, eventSlug);
  }
  findByEventSlug(eventSlug: string) {
    return events.findByEventSlug(eventSlug);
  }
  listForAttendee(attendeeId: string) {
    return events.listForAttendee(attendeeId);
  }
  organizationsOf(attendeeId: string) {
    return events.organizationsOf(attendeeId);
  }
  findOrganization(slug: string) {
    return events.findOrganization(slug);
  }
  listForOrganization(organizationSlug: string, viewerId?: string) {
    return events.listForOrganization(organizationSlug, viewerId);
  }
  organizerRoles(eventId: string, attendeeId: string) {
    return events.organizerRoles(eventId, attendeeId);
  }
  hasOrganizationAccess(organizationSlug: string, attendeeId: string) {
    return events.hasOrganizationAccess(organizationSlug, attendeeId);
  }
  isOrganizer(eventId: string, attendeeId: string) {
    return events.isOrganizer(eventId, attendeeId);
  }
  create(input: Parameters<EventRepository["create"]>[0]) {
    return events.create(input);
  }
  update(eventId: string, details: EventDetails) {
    return events.update(eventId, details);
  }
  setStatus(eventId: string, status: EventRecord["status"]) {
    return events.setStatus(eventId, status);
  }
  roster(eventId: string) {
    return events.roster(eventId);
  }
  attachRoster(eventId: string, attendeeIds: string[]) {
    return events.attachRoster(eventId, attendeeIds);
  }
  participantIds(eventId: string) {
    return events.participantIds(eventId);
  }
  rosterPerson(eventId: string, by: { id: string } | { email: string }) {
    return events.rosterPerson(eventId, by);
  }
  checkEmails(eventId: string, emails: string[]) {
    return events.checkEmails(eventId, emails);
  }
  clearOptOut(eventId: string, email: string) {
    return events.clearOptOut(eventId, email);
  }
  correctEmail(eventId: string, attendeeId: string, email: string) {
    return events.correctEmail(eventId, attendeeId, email);
  }
  queueInvitations(eventId: string, attendeeId: string | null, resendAfterMinutes: number) {
    return events.queueInvitations(eventId, attendeeId, resendAfterMinutes);
  }
  countToRemind(eventId: string, everyHours: number) {
    return events.countToRemind(eventId, everyHours);
  }
  queueReminders(eventId: string, everyHours: number) {
    return events.queueReminders(eventId, everyHours);
  }
  markClaimed(eventId: string, attendeeId: string) {
    return events.markClaimed(eventId, attendeeId);
  }
  setRevoked(eventId: string, attendeeId: string, revoked: boolean) {
    return events.setRevoked(eventId, attendeeId, revoked);
  }
  rosterState(eventId: string, attendeeId: string) {
    return events.rosterState(eventId, attendeeId);
  }

  importRoster(eventId: string, records: Parameters<EventRepository["importRoster"]>[1]) {
    return events.importRoster(eventId, records);
  }

  async analytics(eventId: string) {
    const { rows } = await query<{
      roster: string;
      not_invited: string;
      invite_failed: string;
      invited: string;
      claimed: string;
      removed: string;
      profiles: string;
      matches: string;
      pending_intros: string;
      accepted_intros: string;
      asked: string;
      goals: Array<{ intent: string; count: number }> | null;
    }>(
      `select
         (select count(*) from event_participants where event_id = $1 and revoked_at is null) as roster,
         (select count(*) from event_participants where event_id = $1 and revoked_at is null and invited_at is null and invite_queued_at is null and invite_error is null and claimed_at is null) as not_invited,
         (select count(*) from event_participants where event_id = $1 and revoked_at is null and invite_error is not null and claimed_at is null) as invite_failed,
         (select count(*) from event_participants where event_id = $1 and revoked_at is null and invited_at is not null) as invited,
         (select count(*) from event_participants where event_id = $1 and revoked_at is null and claimed_at is not null) as claimed,
         (select count(*) from event_participants where event_id = $1 and revoked_at is not null) as removed,
         (select count(*) from event_participants where event_id = $1 and revoked_at is null and profile_updated_at is not null) as profiles,
         (select count(*) from event_matches where event_id = $1) as matches,
         (select count(*) from intro_requests where event_id = $1 and status = 'pending') as pending_intros,
         (select count(*) from intro_requests where event_id = $1 and status = 'accepted') as accepted_intros,
         (select count(*) from intro_requests where event_id = $1) as asked,
         (select json_agg(g order by g.count desc, g.intent) from (
            select intent, count(*)::int as count from event_participants
             where event_id = $1 and revoked_at is null and profile_updated_at is not null group by intent) g) as goals`,
      [eventId]
    );
    return {
      roster: Number(rows[0]?.roster ?? 0),
      notInvited: Number(rows[0]?.not_invited ?? 0),
      inviteFailed: Number(rows[0]?.invite_failed ?? 0),
      invited: Number(rows[0]?.invited ?? 0),
      claimed: Number(rows[0]?.claimed ?? 0),
      removed: Number(rows[0]?.removed ?? 0),
      profiles: Number(rows[0]?.profiles ?? 0),
      matches: Number(rows[0]?.matches ?? 0),
      pendingIntros: Number(rows[0]?.pending_intros ?? 0),
      acceptedIntros: Number(rows[0]?.accepted_intros ?? 0),
      asked: Number(rows[0]?.asked ?? 0),
      goals: rows[0]?.goals ?? [],
    };
  }
}
