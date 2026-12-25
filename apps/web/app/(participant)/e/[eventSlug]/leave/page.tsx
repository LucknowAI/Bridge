import Link from "next/link";
import AttendeeShell from "@/components/participant/AttendeeShell";
import { ActionForm } from "@/components/ui/form";
import { requireParticipantEvent } from "@/src/lib/auth";
import { leaveEventAction } from "../../../../actions/safety.actions";

/** Asks once before someone's profile is deleted. */
export default async function LeavePage({ params }: { params: Promise<{ eventSlug: string }> }) {
  const { eventSlug } = await params;
  const { event } = await requireParticipantEvent(eventSlug, `/e/${eventSlug}/leave`);
  return <AttendeeShell eventSlug={eventSlug} eventName={event.name}>
    <h1>Leave {event.name}?</h1>
    <p className="lede">This deletes your profile, your requests and your connections here. People you connected with can no longer see your details. It cannot be undone.</p>
    <p className="lede" style={{ marginTop: 12 }}>If you are on no other event, your whole account is deleted too.</p>
    <div className="choice-buttons">
      <ActionForm action={leaveEventAction.bind(null, eventSlug)} label="Leave and delete" pendingLabel="Deleting…" look="danger" />
      <Link className="btn btn-secondary" href={`/e/${eventSlug}`}>Stay</Link>
    </div>
  </AttendeeShell>;
}
