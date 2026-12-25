-- Communities (organizations) and their teams.
--
-- city / website: shown to the Bridge team, and asked when joining.
-- paused_at / paused_reason: a Bridge Keeper stopped the community. Its team
-- and its events are unavailable until it is started again; nothing is lost.
-- organization_members.invited_at: when the person was last asked to join the team.
-- registered_attendees.last_signed_in_at: tells an invited team member who
-- has not come yet from one who has.

alter table organizations add column if not exists city text;
alter table organizations add column if not exists website text;
alter table organizations add column if not exists paused_at timestamptz;
alter table organizations add column if not exists paused_reason text;
alter table organization_members add column if not exists invited_at timestamptz;
alter table registered_attendees add column if not exists last_signed_in_at timestamptz;

-- Anyone who opened an event has evidently signed in.
update registered_attendees a
   set last_signed_in_at = c.claimed_at
  from (select attendee_id, max(claimed_at) as claimed_at from event_participants group by attendee_id) c
 where c.attendee_id = a.id and c.claimed_at is not null and a.last_signed_in_at is null;
