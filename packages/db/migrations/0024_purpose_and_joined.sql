-- login_challenges.purpose: a code that confirms an address on the "run your
-- event" form must not sign anyone in, and the other way round.
--
-- organization_members.joined_at: when the person first opened the community.
-- Until then its team sees only the address it typed, not what Bridge
-- already knows about that person.

alter table login_challenges add column if not exists purpose text not null default 'sign-in';
alter table organization_members add column if not exists joined_at timestamptz;

update organization_members m
   set joined_at = a.last_signed_in_at
  from registered_attendees a
 where a.id = m.attendee_id and m.joined_at is null and a.last_signed_in_at is not null
   and (m.invited_at is null or a.last_signed_in_at > m.invited_at);
