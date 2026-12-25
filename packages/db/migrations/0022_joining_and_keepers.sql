-- Communities asking to join, and the Bridge team that looks after them.
--
-- join_requests: 'unconfirmed' until the e-mail address is confirmed with a
-- code, then 'new' until a Bridge Keeper decides. One open request per address.
--
-- bridge_keepers: the Bridge team. `secret` belongs to the person's
-- authenticator app and is stored encrypted; it counts only once confirmed
-- with a code. `last_step` stops a code from being used twice.

create table if not exists join_requests (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  email           text not null,
  community       text not null,
  city            text not null,
  website         text not null,
  next_event      text,
  status          text not null default 'unconfirmed' check (status in ('unconfirmed', 'new', 'approved', 'declined')),
  created_at      timestamptz not null default now(),
  confirmed_at    timestamptz,
  decided_at      timestamptz,
  decided_by      uuid references registered_attendees(id) on delete set null,
  reason          text,
  organization_id uuid references organizations(id) on delete set null
);
create unique index if not exists idx_join_requests_one_open on join_requests (email) where status = 'new';
create index if not exists idx_join_requests_status on join_requests (status, confirmed_at);

create table if not exists bridge_keepers (
  attendee_id  uuid primary key references registered_attendees(id) on delete cascade,
  secret       text,
  confirmed_at timestamptz,
  last_step    bigint,
  created_at   timestamptz not null default now()
);
