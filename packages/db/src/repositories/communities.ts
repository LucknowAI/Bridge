import { query, transaction } from "../client";
import * as outbox from "./outbox";
import type { OrganizerRole } from "./events";

export interface Community {
  id: string;
  name: string;
  slug: string;
  city: string | null;
  website: string | null;
  created_at: Date;
}

export interface TeamMember {
  id: string;
  name: string | null;
  email: string;
  role: OrganizerRole;
  invited_at: Date | null;
  /** They have opened the community. Until then only their address is shown. */
  joined: boolean;
}

export async function findBySlug(slug: string): Promise<Community | null> {
  const { rows } = await query<Community>(`select id, name, slug, city, website, created_at from organizations where slug = $1 and paused_at is null`, [slug]);
  return rows[0] ?? null;
}

export async function update(id: string, details: { name: string; city: string; website: string | null }): Promise<void> {
  await query(`update organizations set name = $2, city = $3, website = $4 where id = $1`, [id, details.name, details.city, details.website]);
}

const TEAM = `select a.id, case when m.joined_at is not null then a.name end as name, a.email, m.role, m.invited_at, m.joined_at is not null as joined
    from organization_members m join registered_attendees a on a.id = m.attendee_id`;

export async function team(communityId: string): Promise<TeamMember[]> {
  const { rows } = await query<TeamMember>(
    `${TEAM} where m.organization_id = $1 order by array_position(array['owner', 'admin', 'organizer'], m.role), name nulls last, a.email`, [communityId]);
  return rows;
}

export async function member(communityId: string, attendeeId: string): Promise<TeamMember | null> {
  const { rows } = await query<TeamMember>(`${TEAM} where m.organization_id = $1 and m.attendee_id = $2`, [communityId, attendeeId]);
  return rows[0] ?? null;
}

/** Adds someone to the team, known to Bridge or not, and queues their e-mail. False when they are on it already. */
export async function addMember(input: { communityId: string; email: string; role: OrganizerRole; invitedBy: string }): Promise<boolean> {
  return transaction(async (client) => {
    await client.query(`insert into registered_attendees (email) values ($1) on conflict (email) do nothing`, [input.email]);
    const { rows: [person] } = await client.query<{ id: string }>(`select id from registered_attendees where email = $1`, [input.email]);
    const { rowCount } = await client.query(
      `insert into organization_members (organization_id, attendee_id, role, invited_at) values ($1, $2, $3, now())
       on conflict (organization_id, attendee_id) do nothing`, [input.communityId, person!.id, input.role]);
    if (!rowCount) return false;
    await queueInvitation(client, input.communityId, person!.id);
    return true;
  });
}

/** Their first visit to the community. */
export async function markJoined(communityId: string, attendeeId: string): Promise<void> {
  await query(`update organization_members set joined_at = now() where organization_id = $1 and attendee_id = $2 and joined_at is null`, [communityId, attendeeId]);
}

/** Asks a member who has not signed in again; false when that was less than `afterMinutes` ago. */
export async function inviteAgain(communityId: string, attendeeId: string, afterMinutes: number): Promise<boolean> {
  return transaction(async (client) => {
    const { rowCount } = await client.query(
      `update organization_members set invited_at = now()
        where organization_id = $1 and attendee_id = $2 and (invited_at is null or invited_at < now() - make_interval(mins => $3))`,
      [communityId, attendeeId, afterMinutes]);
    if (rowCount) await queueInvitation(client, communityId, attendeeId);
    return Boolean(rowCount);
  });
}

const queueInvitation = (client: { query: typeof query }, communityId: string, attendeeId: string) =>
  outbox.enqueue({ eventId: null, recipientId: attendeeId, kind: "team.invited", subjectId: communityId, dedupeKey: `team.invited:${communityId}:${attendeeId}:${Date.now()}` }, client);

/** True when the community still has an owner without this person. Changes to one team take turns, so two owners cannot remove each other. */
async function ownedByAnother(client: { query: typeof query }, communityId: string, attendeeId: string): Promise<boolean> {
  await client.query(`select 1 from organizations where id = $1 for update`, [communityId]);
  const { rowCount } = await client.query(
    `select 1 from organization_members where organization_id = $1 and attendee_id <> $2 and role = 'owner' limit 1`, [communityId, attendeeId]);
  return Boolean(rowCount);
}

/** False when they are not on the team, or when it would leave no owner. */
export async function setRole(communityId: string, attendeeId: string, role: OrganizerRole): Promise<boolean> {
  return transaction(async (client) => {
    if (!(await ownedByAnother(client, communityId, attendeeId)) && role !== "owner") return false;
    const { rowCount } = await client.query(`update organization_members set role = $3 where organization_id = $1 and attendee_id = $2`, [communityId, attendeeId, role]);
    return (rowCount ?? 0) > 0;
  });
}

/** Takes someone off the team and off every event of the community they helped run. False when it would leave no owner. */
export async function removeMember(communityId: string, attendeeId: string): Promise<boolean> {
  return transaction(async (client) => {
    if (!(await ownedByAnother(client, communityId, attendeeId))) return false;
    await client.query(
      `delete from event_organizers eo using events e where e.id = eo.event_id and e.organization_id = $1 and eo.attendee_id = $2`, [communityId, attendeeId]);
    const { rowCount } = await client.query(`delete from organization_members where organization_id = $1 and attendee_id = $2`, [communityId, attendeeId]);
    return (rowCount ?? 0) > 0;
  });
}

/** What an e-mail about a community needs; also for a paused one. */
export async function basics(id: string): Promise<{ name: string; slug: string; paused_reason: string | null } | null> {
  const { rows } = await query<{ name: string; slug: string; paused_reason: string | null }>(`select name, slug, paused_reason from organizations where id = $1`, [id]);
  return rows[0] ?? null;
}
