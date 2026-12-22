import AttendeeShell from "@/components/participant/AttendeeShell";
import { requireParticipantEvent } from "@/src/lib/auth";
import SearchForm from "./SearchForm";

export default async function SearchPage({ params }: { params: Promise<{ eventSlug: string }> }) {
  const { eventSlug } = await params;
  const { session, event, container } = await requireParticipantEvent(eventSlug, `/e/${eventSlug}/search`, "search");
  const [domains, viewer, waiting] = await Promise.all([
    container.participants.listDomains(event.id),
    container.participants.findProfile(event.id, session.attendeeId),
    container.intros.countWaiting(event.id, session.attendeeId),
  ]);
  return <AttendeeShell eventSlug={eventSlug} eventName={event.name} active="search" waiting={waiting}>
    <h1>Find someone</h1>
    <p className="lede">Say who you would like to meet, in your own words.</p>
    <SearchForm eventSlug={eventSlug} viewerName={viewer?.name ?? ""} intents={event.intents} domains={domains} />
  </AttendeeShell>;
}
