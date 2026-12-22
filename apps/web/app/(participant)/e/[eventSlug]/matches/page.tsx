import Link from "next/link";
import { redirect } from "next/navigation";
import { toPersonCard } from "@/src/application/person-card";
import { getMyMatches } from "@/src/application/use-cases/get-my-matches";
import { getMatchStatus } from "@/src/application/use-cases/get-match-status";
import { eventAllows } from "@/src/domain/shared/event-lifecycle";
import { requireParticipantEvent } from "@/src/lib/auth";
import AttendeeShell from "@/components/participant/AttendeeShell";
import MatchStatus from "@/components/participant/MatchStatus";
import PersonCard from "@/components/participant/PersonCard";
import { refreshParticipantMatches } from "../../../../actions/match.actions";
import { requestParticipantIntro } from "../../../../actions/intro.actions";

export default async function MatchesPage({ params, searchParams }: {
  params: Promise<{ eventSlug: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const { eventSlug } = await params;
  const notice = await searchParams;
  const { session, event, container } = await requireParticipantEvent(eventSlug, `/e/${eventSlug}/matches`, "viewMatches");
  const viewer = await container.participants.findProfile(event.id, session.attendeeId);
  if (!viewer?.profileComplete) redirect(`/e/${eventSlug}/profile`);
  const [matches, state, intros] = await Promise.all([
    getMyMatches({ eventId: event.id, participantId: session.attendeeId, limit: 12 }, container.matches),
    getMatchStatus({ eventId: event.id, participantId: session.attendeeId }, container.matchQueue),
    container.intros.listForParticipant(event.id, session.attendeeId),
  ]);
  const canRefresh = eventAllows(event.status, "refreshMatches");
  const ask = eventAllows(event.status, "requestIntro") ? requestParticipantIntro.bind(null, eventSlug) : undefined;
  const waiting = intros.filter((intro) => intro.status === "pending" && intro.recipientId === session.attendeeId).length;

  return <AttendeeShell eventSlug={eventSlug} eventName={event.name} active="matches" closed={event.status === "closed"} waiting={waiting}>
    <h1>People to meet</h1>
    <p className="lede">Best fit first. Ask to meet, and they get an e-mail.</p>
    {notice.saved && <p role="status" className="notice">Profile saved. Your list updates by itself.</p>}
    {!viewer.visible && event.status === "open" && <p className="notice">Your profile is hidden, so nobody new can find you. <Link href={`/e/${eventSlug}/profile`}>Show it again</Link></p>}
    {event.status === "closed" && <p className="notice">This event has closed. Your list stays here, but you can no longer ask to meet someone new.</p>}
    <MatchStatus state={state} hasMatches={matches.length > 0} refresh={canRefresh ? refreshParticipantMatches.bind(null, eventSlug) : undefined} />
    {matches.length > 0 && <div className="card-list">
      {matches.map((match) => <PersonCard key={match.participant.attendeeId} person={toPersonCard(viewer, match, intros)} eventSlug={eventSlug} ask={ask} />)}
    </div>}
  </AttendeeShell>;
}
