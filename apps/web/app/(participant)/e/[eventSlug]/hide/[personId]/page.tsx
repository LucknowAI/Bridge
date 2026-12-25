import { redirect } from "next/navigation";
import AttendeeShell from "@/components/participant/AttendeeShell";
import HideForm from "@/components/participant/HideForm";
import { requireParticipantEvent } from "@/src/lib/auth";
import { hidePersonAction } from "../../../../../actions/safety.actions";

/** Asks once before two people stop seeing each other. */
export default async function HidePersonPage({ params }: { params: Promise<{ eventSlug: string; personId: string }> }) {
  const { eventSlug, personId } = await params;
  const back = `/e/${eventSlug}/connections`;
  const { session, event, container } = await requireParticipantEvent(eventSlug, back, "viewMatches");
  // Only someone they have a request or connection with can be named here.
  const intros = await container.intros.listForParticipant(event.id, session.attendeeId);
  if (!intros.some((intro) => intro.requesterId === personId || intro.recipientId === personId)) redirect(back);
  const person = await container.participants.findProfile(event.id, personId);
  if (!person) redirect(back);
  const first = person.name.split(/\s+/)[0]!;
  return <AttendeeShell eventSlug={eventSlug} eventName={event.name} active="connections" closed={event.status === "closed"}>
    <h1>Hide {person.name}?</h1>
    <p className="lede">You will not see each other again at this event. {first} is not told.</p>
    <HideForm action={hidePersonAction.bind(null, eventSlug, personId)} name={first} back={back} />
  </AttendeeShell>;
}
