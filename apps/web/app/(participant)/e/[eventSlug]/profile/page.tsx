import { notFound } from "next/navigation";
import AttendeeShell from "@/components/participant/AttendeeShell";
import ProfileForm from "@/components/participant/ProfileForm";
import { missingRequiredFields, readProfileForm } from "@/src/domain/participant/profile-form";
import { requireParticipantEvent } from "@/src/lib/auth";
import { saveParticipantProfile } from "../../../../actions/participant.actions";

export default async function ProfilePage({ params }: { params: Promise<{ eventSlug: string }> }) {
  const { eventSlug } = await params;
  const { session, event, container } = await requireParticipantEvent(eventSlug, `/e/${eventSlug}/profile`, "saveProfile");
  const [profile, waiting] = await Promise.all([
    container.participants.findProfile(event.id, session.attendeeId),
    container.intros.countWaiting(event.id, session.attendeeId),
  ]);
  if (!profile) notFound();
  // Before the first save, the organizer's roster fills in the links; afterwards the person's own choice stands.
  const links = profile.profileComplete ? profile : await container.participants.rosterLinks(session.attendeeId);
  const intents = event.intents?.length ? event.intents : ["NETWORKING"];
  const form = readProfileForm(event.form_config);
  // Saved under an older form that now requires something they left empty.
  const missing = profile.profileComplete && (profile.formVersion ?? 0) < form.version ? missingRequiredFields(form, profile) : [];

  return <AttendeeShell eventSlug={eventSlug} eventName={event.name} active="profile" waiting={waiting}>
    <h1>{profile.profileComplete ? "Your profile" : "Check your profile"}</h1>
    <p className="lede">{profile.profileComplete
      ? "This is what other attendees see. Changes update your list of people."
      : "This is what other attendees will see. It takes about two minutes, then we show you who to meet."}</p>
    {missing.length > 0 && <p role="status" className="notice">
      The organizer now asks for: {missing.map((key) => form.fields[key].label).join(", ")}. Your matches keep working meanwhile.
    </p>}
    <ProfileForm action={saveParticipantProfile.bind(null, eventSlug)} intents={intents} zones={event.zones ?? []} form={form} profile={{
      name: profile.name, designation: profile.designation, domain: profile.domain, aboutMe: profile.aboutMe,
      selfDescription: profile.selfDescription, mostImpressiveBuild: profile.mostImpressiveBuild,
      yearsOfExperience: profile.yearsOfExperience, interests: profile.interests, intent: profile.intent, venueZone: profile.venueZone, visible: profile.visible,
      linkedinUrl: links.linkedinUrl ?? null, githubUrl: links.githubUrl ?? null,
      email: profile.email ?? null, phone: profile.phone ?? null, shareEmail: profile.shareEmail ?? false, sharePhone: profile.sharePhone ?? false,
    }} />
  </AttendeeShell>;
}
