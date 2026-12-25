import { attendees, communities, events, outbox, query } from "../src/index";
import { whenAndWhere } from "../../../apps/web/src/domain/shared/event-schedule";
import { getContainer } from "../../../apps/web/src/composition/container";

/**
 * Delivers one queued notification. Details are read at send time, so the
 * message reflects the current state; an interaction that no longer exists
 * is closed without sending. Failures retry with backoff (see outbox.fail).
 */
export async function processNotification(onlyEventId: string | null = null): Promise<boolean> {
  const item = await outbox.claim(onlyEventId);
  if (!item) return false;
  try {
    const delivered = await deliver(item);
    if (delivered) await outbox.markSent(item.id);
    else await outbox.skip(item.id, "nothing to send any more");
  } catch (error) {
    console.error(`[worker:notify] ${item.kind} #${item.id} failed`, error);
    await outbox.fail(item.id, error instanceof Error ? error.message : String(error));
  }
  return true;
}

async function deliver(item: outbox.OutboxItem): Promise<boolean> {
  const { notifications } = getContainer();
  const base = (process.env.APP_BASE_URL || "").replace(/\/$/, "");
  if (item.kind === "team.invited") {
    const [community, member] = await Promise.all([communities.basics(item.subject_id), communities.member(item.subject_id, item.recipient_id)]);
    if (!community || !member) return false;
    await notifications.teamInvitation({ recipientEmail: member.email, recipientName: member.name, communityName: community.name, link: `${base}/orgs/${community.slug}/events` });
    return true;
  }

  if (!item.event_id) return false;
  const [event, recipient] = await Promise.all([events.basics(item.event_id), attendees.findById(item.recipient_id)]);
  if (!event || !recipient?.email) return false;
  const to = { recipientEmail: recipient.email, recipientName: recipient.name ?? "there", eventName: event.name };

  if (item.kind === "report.created") {
    await notifications.personReported({ ...to, link: `${base}/orgs/${event.organization_slug}/events/${event.slug}/reports` });
    return true;
  }
  if (item.kind === "invitation" || item.kind === "reminder") return deliverEventMail(item.kind, item.event_id, event, base, item.recipient_id);

  // The rest is between two attendees, and only while this one still attends.
  if (!(await events.isParticipant(item.event_id, item.recipient_id))) return false;

  if (item.kind === "intro.requested" || item.kind === "intro.accepted") {
    const { rows: [intro] } = await query<{ requester_id: string; recipient_id: string; status: string }>(
      `select requester_id, recipient_id, status from intro_requests where id = $1`, [item.subject_id]);
    if (!intro || intro.status !== (item.kind === "intro.requested" ? "pending" : "accepted")) return false;
    const target = { ...to, otherName: await otherName(intro, item.recipient_id), link: `${base}/e/${event.slug}/connections#intro-${item.subject_id}` };
    await (item.kind === "intro.requested" ? notifications.introRequested(target) : notifications.introAccepted(target));
    return true;
  }

  const { rows: [request] } = await query<{ intro_id: string; requester_id: string; recipient_id: string; status: string; zone: string | null }>(
    `select intro_id, requester_id, recipient_id, status, zone from location_requests where id = $1`, [item.subject_id]);
  if (!request) return false;
  const target = { ...to, otherName: await otherName(request, item.recipient_id), link: `${base}/e/${event.slug}/connections#intro-${request.intro_id}` };
  if (item.kind === "location.requested") {
    if (request.status !== "pending") return false;
    await notifications.locationRequested(target);
  } else {
    await notifications.locationAnswered({ ...target, zone: request.status === "answered" ? request.zone : null });
  }
  return true;
}

/** Skipped when it is no longer wanted: the event closed, or the person was removed or already did it. */
async function deliverEventMail(kind: "invitation" | "reminder", eventId: string, event: events.EventBasics, base: string, attendeeId: string): Promise<boolean> {
  const person = await events.rosterPerson(eventId, { id: attendeeId });
  if (!person || person.revoked_at || event.status !== "open" || person.profile_updated_at || (kind === "invitation" && person.claimed_at)) return false;
  const { notifications } = getContainer();
  const mail = { email: person.email, name: person.name, eventName: event.name, organizationName: event.organization_name, when: whenAndWhere({ ...event, ends_at: null }), eventUrl: `${base}/e/${event.slug}` };
  if (kind === "reminder") {
    await notifications.reminder(mail);
    return true;
  }
  try {
    await notifications.invitation(mail);
    await events.recordInvitation(eventId, attendeeId, null);
    return true;
  } catch (error) {
    // Shown beside the person straight away; a later attempt may still get through.
    await events.recordInvitation(eventId, attendeeId, (error instanceof Error ? error.message : String(error)).slice(0, 300));
    throw error;
  }
}

async function otherName(pair: { requester_id: string; recipient_id: string }, me: string): Promise<string> {
  const other = await attendees.findById(pair.requester_id === me ? pair.recipient_id : pair.requester_id);
  return other?.name ?? "A participant";
}
