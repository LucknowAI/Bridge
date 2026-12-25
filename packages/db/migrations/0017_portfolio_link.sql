-- A portfolio or own website, beside the LinkedIn and GitHub links of 0016.
-- On registered_attendees it comes from the roster and pre-fills the
-- person's own form; on event_participants it is what they saved.

alter table registered_attendees add column if not exists portfolio_url text;
alter table event_participants add column if not exists portfolio_url text;
