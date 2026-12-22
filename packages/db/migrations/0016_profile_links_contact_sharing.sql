-- Profile links and per-person contact sharing.
--
-- linkedin_url / github_url: on registered_attendees they come from the
-- roster and only pre-fill the person's own form. On event_participants they
-- are what the person saved, and what other attendees see.
--
-- share_email / share_phone: whether accepted connections see the detail.
-- Off unless the person switches it on.
--
-- contact_shares: a detail shared with one accepted connection. The rows
-- added below keep contacts visible for introductions accepted before this
-- change, when accepting revealed both details.

alter table registered_attendees add column if not exists linkedin_url text;
alter table registered_attendees add column if not exists github_url text;

alter table event_participants add column if not exists linkedin_url text;
alter table event_participants add column if not exists github_url text;
alter table event_participants add column if not exists share_email boolean not null default false;
alter table event_participants add column if not exists share_phone boolean not null default false;

create table if not exists contact_shares (
  intro_id    uuid not null references intro_requests(id) on delete cascade,
  attendee_id uuid not null references registered_attendees(id) on delete cascade,
  email       boolean not null default false,
  phone       boolean not null default false,
  updated_at  timestamptz not null default now(),
  primary key (intro_id, attendee_id)
);

insert into contact_shares (intro_id, attendee_id, email, phone)
select r.id, person.id, true, true
  from intro_requests r
 cross join lateral (values (r.requester_id), (r.recipient_id)) as person(id)
 where r.status = 'accepted'
on conflict do nothing;
