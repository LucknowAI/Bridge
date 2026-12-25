-- A shared search result was thrown away whenever anything about any
-- attendee changed, including signing in or being invited. While a room full
-- of people signs in, that is several times a second, so nearly every search
-- started from nothing. Now only changes that can alter who is found count:
-- a saved profile, showing or hiding it, being removed, and a new vector.

create or replace function bump_corpus_revision_on_update() returns trigger language plpgsql as $$
begin
  update events set corpus_revision = corpus_revision + 1 where id in (
    select distinct n.event_id from new_rows n join old_rows o on o.event_id = n.event_id and o.attendee_id = n.attendee_id
     where (n.profile_revision, n.visible, n.revoked_at, n.embedding_model, n.embedding is null)
           is distinct from (o.profile_revision, o.visible, o.revoked_at, o.embedding_model, o.embedding is null));
  return null;
end $$;

drop trigger if exists event_participants_corpus_update on event_participants;
create trigger event_participants_corpus_update after update on event_participants
  referencing old table as old_rows new table as new_rows for each statement execute function bump_corpus_revision_on_update();

-- Never read: people are always compared within one event, a few hundred rows
-- at most, and in an order this index cannot give. It was still updated on
-- every saved profile, and is expensive for the database to keep tidy.
drop index if exists idx_event_participants_embedding;
