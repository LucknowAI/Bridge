-- When and where an event happens, shown to attendees and used to finish it.
--
-- starts_at / ends_at / venue are empty only for events made before this
-- migration. time_zone is where the event takes place: the times are entered
-- and shown in it, whatever zone the reader is in.
--
-- opened_at: when the event was last opened. A finished event that is opened
-- again counts its days from here, so it is not finished again straight away.

alter table events add column if not exists starts_at timestamptz;
alter table events add column if not exists ends_at timestamptz;
alter table events add column if not exists venue text;
alter table events add column if not exists time_zone text not null default 'Asia/Kolkata';
alter table events add column if not exists opened_at timestamptz;
alter table events add constraint events_end_after_start check (starts_at is null or ends_at is null or ends_at > starts_at);

create index if not exists idx_events_open_ends_at on events (ends_at) where status = 'open';
