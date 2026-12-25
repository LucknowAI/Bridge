-- Invitations and reminders go out in the background.
--
-- invite_queued_at: when an invitation was handed to the worker. Until it is
-- delivered (invited_at) or refused (invite_error) the person shows as being
-- sent to, and is not queued twice.
-- reminded_at: when someone who has not finished was last reminded, so
-- nobody is reminded more than once a day.

alter table event_participants add column if not exists invite_queued_at timestamptz;
alter table event_participants add column if not exists reminded_at timestamptz;
