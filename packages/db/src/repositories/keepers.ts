import { query, transaction } from "../client";
import * as outbox from "./outbox";
import type { EventSummary } from "./events";

/** The Bridge team: who they are, and everything they look after. Keepers see totals, never an attendee's details. */
export interface Keeper {
  attendee_id: string;
  /** Encrypted; null until they set up their authenticator app. */
  secret: string | null;
  confirmed_at: Date | null;
}

export async function find(attendeeId: string): Promise<Keeper | null> {
  const { rows } = await query<Keeper>(`select attendee_id, secret, confirmed_at from bridge_keepers where attendee_id = $1`, [attendeeId]);
  return rows[0] ?? null;
}

/** Keeps a new secret until it is confirmed; never replaces a confirmed one. */
export async function offerSecret(attendeeId: string, secret: string): Promise<void> {
  await query(`update bridge_keepers set secret = $2, last_step = null where attendee_id = $1 and confirmed_at is null`, [attendeeId, secret]);
}

/** Spends one time step; false when it, or a later one, was used before. */
export async function useStep(attendeeId: string, step: number): Promise<boolean> {
  const { rowCount } = await query(
    `update bridge_keepers set last_step = $2, confirmed_at = coalesce(confirmed_at, now()) where attendee_id = $1 and (last_step is null or last_step < $2)`, [attendeeId, step]);
  return (rowCount ?? 0) > 0;
}

export async function add(attendeeId: string): Promise<void> {
  await query(`insert into bridge_keepers (attendee_id) values ($1) on conflict (attendee_id) do nothing`, [attendeeId]);
}
export async function reset(attendeeId: string): Promise<boolean> {
  return Boolean((await query(`update bridge_keepers set secret = null, confirmed_at = null, last_step = null where attendee_id = $1`, [attendeeId])).rowCount);
}
export async function remove(attendeeId: string): Promise<boolean> {
  return Boolean((await query(`delete from bridge_keepers where attendee_id = $1`, [attendeeId])).rowCount);
}

// ---- Asking to join

export interface JoinDetails {
  name: string;
  email: string;
  community: string;
  city: string;
  website: string;
  nextEvent: string | null;
}

export interface JoinRequest {
  id: string;
  name: string;
  email: string;
  community: string;
  city: string;
  website: string;
  next_event: string | null;
  status: "unconfirmed" | "new" | "approved" | "declined";
  confirmed_at: Date | null;
  decided_at: Date | null;
  reason: string | null;
}

export async function createRequest(input: JoinDetails): Promise<string> {
  const { rows } = await query<{ id: string }>(
    `insert into join_requests (name, email, community, city, website, next_event) values ($1, $2, $3, $4, $5, $6) returning id`,
    [input.name, input.email, input.community, input.city, input.website, input.nextEvent]);
  return rows[0]!.id;
}

/** The address is theirs: the request replaces an earlier open one and the Bridge team is told. */
export async function confirmRequest(id: string): Promise<boolean> {
  return transaction(async (client) => {
    const { rows: [request] } = await client.query<{ email: string }>(`select email from join_requests where id = $1 and status = 'unconfirmed' for update`, [id]);
    if (!request) return false;
    await client.query(`delete from join_requests where email = $1 and status = 'new'`, [request.email]);
    await client.query(`update join_requests set status = 'new', confirmed_at = now() where id = $1`, [id]);
    const { rows: team } = await client.query<{ attendee_id: string }>(`select attendee_id from bridge_keepers`);
    for (const { attendee_id } of team) {
      await outbox.enqueue({ eventId: null, recipientId: attendee_id, kind: "join.received", subjectId: id, dedupeKey: `join.received:${id}:${attendee_id}` }, client);
    }
    return true;
  });
}

/** Confirmed requests: those waiting first, then the latest decisions. */
export async function listRequests(): Promise<JoinRequest[]> {
  return (await query<JoinRequest>(
    `select * from join_requests where status <> 'unconfirmed' order by status <> 'new', coalesce(decided_at, confirmed_at) desc limit 200`)).rows;
}

export async function findRequest(id: string): Promise<JoinRequest | null> {
  return (await query<JoinRequest>(`select * from join_requests where id = $1`, [id])).rows[0] ?? null;
}

export async function countNewRequests(): Promise<number> {
  return (await query<{ count: number }>(`select count(*)::int as count from join_requests where status = 'new'`)).rows[0]!.count;
}

export interface NewCommunity {
  name: string;
  city: string;
  website: string | null;
  ownerName: string;
  ownerEmail: string;
  /** Tried in order until one is free. */
  slugs: string[];
}

/** Creates the community with its owner and tells them. With a request, also marks it approved; null when it was decided already. */
export async function createCommunity(input: NewCommunity, decision?: { requestId: string; keeperId: string }): Promise<{ id: string; slug: string } | null> {
  return transaction(async (client) => {
    if (decision) {
      const { rowCount } = await client.query(`update join_requests set status = 'approved', decided_at = now(), decided_by = $2 where id = $1 and status = 'new'`, [decision.requestId, decision.keeperId]);
      if (!rowCount) return null;
    }
    await client.query(`select pg_advisory_xact_lock(hashtext('community-slug'))`);
    const { rows: [free] } = await client.query<{ slug: string }>(
      `select s.slug from unnest($1::text[]) with ordinality s(slug, position) where not exists (select 1 from organizations o where o.slug = s.slug) order by s.position limit 1`, [input.slugs]);
    if (!free) throw new Error("No free web address for this community");
    const { rows: [community] } = await client.query<{ id: string }>(
      `insert into organizations (name, slug, city, website) values ($1, $2, $3, $4) returning id`, [input.name, free.slug, input.city, input.website]);
    const { rows: [owner] } = await client.query<{ id: string }>(
      `insert into registered_attendees (name, email) values ($1, $2)
       on conflict (email) do update set name = coalesce(registered_attendees.name, excluded.name) returning id`, [input.ownerName, input.ownerEmail]);
    await client.query(`insert into organization_members (organization_id, attendee_id, role, invited_at) values ($1, $2, 'owner', now())`, [community!.id, owner!.id]);
    if (decision) await client.query(`update join_requests set organization_id = $2 where id = $1`, [decision.requestId, community!.id]);
    await outbox.enqueue({ eventId: null, recipientId: owner!.id, kind: "community.ready", subjectId: community!.id, dedupeKey: `community.ready:${community!.id}` }, client);
    return { id: community!.id, slug: free.slug };
  });
}

export async function declineRequest(id: string, keeperId: string, reason: string): Promise<boolean> {
  return transaction(async (client) => {
    const { rowCount } = await client.query(
      `update join_requests set status = 'declined', decided_at = now(), decided_by = $2, reason = $3 where id = $1 and status = 'new'`, [id, keeperId, reason]);
    // The person may not have an account, so the request itself is who this goes to.
    if (rowCount) await outbox.enqueue({ eventId: null, recipientId: id, kind: "join.declined", subjectId: id, dedupeKey: `join.declined:${id}` }, client);
    return Boolean(rowCount);
  });
}

// ---- Looking after communities

export async function totals(): Promise<{ communities: number; events: number; attendees: number }> {
  return (await query<{ communities: number; events: number; attendees: number }>(
    `select (select count(*)::int from organizations) as communities, (select count(*)::int from events) as events,
            (select count(distinct attendee_id)::int from event_participants where revoked_at is null) as attendees`)).rows[0]!;
}

const EVENTS = `select e.*, o.name as organization_name, o.slug as organization_slug,
         (select count(*)::int from event_participants p where p.event_id = e.id and p.revoked_at is null) as people,
         (select count(*)::int from intro_requests r where r.event_id = e.id and r.status = 'accepted') as agreed
    from events e join organizations o on o.id = e.organization_id`;

export async function eventsComingUp(limit = 10): Promise<EventSummary[]> {
  return (await query<EventSummary>(
    `${EVENTS} where e.status <> 'closed' and o.paused_at is null and (e.ends_at is null or e.ends_at > now()) order by e.starts_at nulls last limit $1`, [limit])).rows;
}

export interface CommunitySummary {
  id: string;
  name: string;
  slug: string;
  city: string | null;
  created_at: Date;
  paused_at: Date | null;
  paused_reason: string | null;
  events: number;
  /** Nobody on the team has signed in yet. */
  waiting: boolean;
}

const COMMUNITIES = `select o.id, o.name, o.slug, o.city, o.created_at, o.paused_at, o.paused_reason,
         (select count(*)::int from events e where e.organization_id = o.id) as events,
         not exists (select 1 from organization_members m join registered_attendees a on a.id = m.attendee_id
                      where m.organization_id = o.id and a.last_signed_in_at is not null) as waiting
    from organizations o`;

/** Every community; `search` looks in its name and its team's names and addresses. */
export async function listCommunities(search = ""): Promise<CommunitySummary[]> {
  return (await query<CommunitySummary>(
    `${COMMUNITIES} where $1 = '' or o.name ilike '%' || $1 || '%' or exists (
       select 1 from organization_members m join registered_attendees a on a.id = m.attendee_id
        where m.organization_id = o.id and (a.name ilike '%' || $1 || '%' or a.email ilike '%' || $1 || '%'))
     order by o.name limit 500`, [search.replace(/[\\%_]/g, "\\$&")])).rows;
}

export interface CommunityOverview extends CommunitySummary {
  attendees: number;
  signed_in: number;
  agreed: number;
}

export async function findCommunity(id: string): Promise<CommunityOverview | null> {
  return (await query<CommunityOverview>(
    `select c.*,
            (select count(distinct p.attendee_id)::int from event_participants p join events e on e.id = p.event_id where e.organization_id = c.id and p.revoked_at is null) as attendees,
            (select count(distinct p.attendee_id)::int from event_participants p join events e on e.id = p.event_id where e.organization_id = c.id and p.revoked_at is null and p.claimed_at is not null) as signed_in,
            (select count(*)::int from intro_requests r join events e on e.id = r.event_id where e.organization_id = c.id and r.status = 'accepted') as agreed
       from (${COMMUNITIES} where o.id = $1) c`, [id])).rows[0] ?? null;
}

export async function eventsOf(communityId: string): Promise<EventSummary[]> {
  return (await query<EventSummary>(`${EVENTS} where o.id = $1 order by e.starts_at desc nulls last, e.created_at desc`, [communityId])).rows;
}

/** Stops a community and tells its owners why; false when it is stopped already. */
export async function pause(communityId: string, reason: string): Promise<boolean> {
  return transaction(async (client) => {
    const { rowCount } = await client.query(`update organizations set paused_at = now(), paused_reason = $2 where id = $1 and paused_at is null`, [communityId, reason]);
    if (!rowCount) return false;
    const { rows: owners } = await client.query<{ attendee_id: string }>(`select attendee_id from organization_members where organization_id = $1 and role = 'owner'`, [communityId]);
    for (const { attendee_id } of owners) {
      await outbox.enqueue({ eventId: null, recipientId: attendee_id, kind: "community.paused", subjectId: communityId, dedupeKey: `community.paused:${communityId}:${attendee_id}:${Date.now()}` }, client);
    }
    return true;
  });
}

export async function resume(communityId: string): Promise<boolean> {
  return Boolean((await query(`update organizations set paused_at = null, paused_reason = null where id = $1 and paused_at is not null`, [communityId])).rowCount);
}
