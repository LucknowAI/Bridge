import Link from "next/link";
import { notFound } from "next/navigation";
import AttendeeShell from "@/components/participant/AttendeeShell";
import ProfileForm from "@/components/participant/ProfileForm";
import QuestionsForm from "@/components/participant/QuestionsForm";
import LegalLinks from "@/components/ui/LegalLinks";
import { linksOf } from "@/src/domain/participant/profile-links";
import { clip, LIMITS } from "@/src/domain/shared/validation";
import { requireParticipantEvent } from "@/src/lib/auth";
import { saveParticipantProfile } from "../../../../actions/participant.actions";

/** First visit: five questions. After that, the full profile. */
export default async function ProfilePage({ params }: { params: Promise<{ eventSlug: string }> }) {
  const { eventSlug } = await params;
  const { session, event, container } = await requireParticipantEvent(eventSlug, `/e/${eventSlug}/profile`, "saveProfile");
  const profile = await container.participants.findProfile(event.id, session.attendeeId);
  if (!profile) notFound();
  const save = saveParticipantProfile.bind(null, eventSlug);
  const askMeAbout = profile.mostImpressiveBuild && clip(profile.mostImpressiveBuild, LIMITS.mostImpressiveBuild);

  if (!profile.profileComplete) {
    const links = await container.participants.rosterLinks(session.attendeeId);
    return <AttendeeShell eventSlug={eventSlug} eventName={event.name}>
      <h1>Five quick questions</h1>
      <p className="lede">So we can find the right people for you.</p>
      <QuestionsForm action={save} intents={event.intents} known={{
        designation: profile.designation, domain: profile.domain, askMeAbout, aboutMe: profile.aboutMe ?? profile.selfDescription, links,
      }} />
    </AttendeeShell>;
  }

  const waiting = await container.intros.countWaiting(event.id, session.attendeeId);
  return <AttendeeShell eventSlug={eventSlug} eventName={event.name} active="profile" waiting={waiting}>
    <h1>Your profile</h1>
    <p className="lede">This is what other attendees see. Changes update your list of people.</p>
    <ProfileForm action={save} intents={event.intents} profile={{
      name: profile.name, designation: profile.designation, domain: profile.domain, aboutMe: profile.aboutMe, askMeAbout,
      interests: profile.interests, intent: profile.intent, visible: profile.visible,
      links: linksOf(profile),
      email: profile.email ?? null, phone: profile.phone ?? null, shareEmail: profile.shareEmail ?? false, sharePhone: profile.sharePhone ?? false,
    }} />
    <section className="panel">
      <h2>Leave this event</h2>
      <p className="lede">This deletes your profile and your requests here.</p>
      <p><Link className="btn btn-danger" href={`/e/${eventSlug}/leave`}>Leave and delete</Link></p>
      <LegalLinks />
    </section>
  </AttendeeShell>;
}
