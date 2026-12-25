-- People can hide someone, report them to the organiser, and leave an event.
--
-- hidden_people: neither side sees the other at this event again, whoever
-- hid whom. The other person is not told.
--
-- reports: what someone told the organiser about another attendee. Kept if
-- the reporter leaves; gone when the reported person is erased.
--
-- event_opt_outs: people who left and had their details deleted. Only a hash
-- is kept, so uploading the same list again does not bring them back.

create table if not exists hidden_people (
  event_id   uuid not null,
  person_id  uuid not null,
  hidden_id  uuid not null,
  created_at timestamptz not null default now(),
  primary key (event_id, person_id, hidden_id),
  foreign key (event_id, person_id) references event_participants(event_id, attendee_id) on delete cascade,
  foreign key (event_id, hidden_id) references event_participants(event_id, attendee_id) on delete cascade,
  check (person_id <> hidden_id)
);
create index if not exists idx_hidden_people_hidden on hidden_people (event_id, hidden_id);

create table if not exists reports (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references events(id) on delete cascade,
  reporter_id uuid references registered_attendees(id) on delete set null,
  reported_id uuid not null references registered_attendees(id) on delete cascade,
  message     text not null,
  created_at  timestamptz not null default now(),
  handled_at  timestamptz
);
create index if not exists idx_reports_open on reports (event_id, created_at) where handled_at is null;

create table if not exists event_opt_outs (
  event_id   uuid not null references events(id) on delete cascade,
  email_hash text not null,
  created_at timestamptz not null default now(),
  primary key (event_id, email_hash)
);
