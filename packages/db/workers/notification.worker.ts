import { attendees, events, outbox, query } from "../src/index";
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
  if (!item.event_id) return false;
  const { notifications } = getContainer();
  const [event, recipient] = await Promise.all([events.basics(item.event_id), attendees.findById(item.recipient_id)]);
  if (!event || !recipient?.email) return false;
  const base = (process.env.APP_BASE_URL || "").replace(/\/$/, "");
  const to = { recipientEmail: recipient.email, recipientName: recipient.name ?? "there", eventName: event.name };

  if (item.kind === "report.created") {
    await notifications.personReported({ ...to, link: `${base}/orgs/${event.organization_slug}/events/${event.slug}/reports` });
    return true;
  }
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

async function otherName(pair: { requester_id: string; recipient_id: string }, me: string): Promise<string> {
  const other = await attendees.findById(pair.requester_id === me ? pair.recipient_id : pair.requester_id);
  return other?.name ?? "A participant";
}
