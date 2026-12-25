"use server";

import { upsertParticipant } from "../../src/application/use-cases/upsert-participant";
import { getContainer } from "../../src/composition/container";
import { assertEventAllows } from "../../src/domain/shared/event-lifecycle";
import type { Intent } from "../../src/domain/participant/intent";
import { PROFILE_LINKS } from "../../src/domain/participant/profile-links";
import { INTEREST_CHOICES, OTHER_FIELD } from "../../src/domain/participant/profile-questions";
import { clearSession, endIdentityProviderSession, getSession } from "../../lib/session";
import { runFormAction, type FormState } from "../../lib/form-state";
import { redirect } from "next/navigation";

export async function saveParticipantProfile(eventSlug: string, _state: FormState, formData: FormData): Promise<FormState> {
  return runFormAction(formData, async () => {
    await saveProfile(eventSlug, formData);
    redirect(`/e/${eventSlug}/matches?saved=1`);
  });
}

async function saveProfile(eventSlug: string, formData: FormData) {
  const session = await getSession();
  if (!session) throw new Error("Sign in before saving your profile");
  const container = getContainer();
  const event = await container.events.findByEventSlug(eventSlug);
  if (!event || !(await container.participants.hasEventAccess(event.id, session.attendeeId))) {
    throw new Error("You are not on this event's registration list");
  }
  assertEventAllows(event.status, "saveProfile");

  // A goal this event does not offer counts as not answered, and is reported with the other answers.
  const goal = String(formData.get("intent") ?? "");
  // The questions page leaves the sharing switches out, so they keep what they are.
  const asked = formData.has("switches.submitted");
  const onOff = (name: string) => asked ? formData.get(name) === "on" : undefined;
  await upsertParticipant({
    eventId: event.id,
    attendeeId: session.attendeeId,
    intent: (event.intents.includes(goal) ? goal : "") as Intent,
    interests: [...INTEREST_CHOICES.filter((choice) => formData.get(`interests.${choice}`) === "on"), ...String(formData.get("interests") ?? "").split(",")],
    aboutMe: nullable(formData.get("aboutMe")),
    designation: nullable(formData.get("designation")),
    domain: nullable(formData.get(formData.get("domain") === OTHER_FIELD ? "domainOther" : "domain")),
    mostImpressiveBuild: nullable(formData.get("mostImpressiveBuild")),
    visible: onOff("visible"),
    ...Object.fromEntries(PROFILE_LINKS.map(({ key }) => [key, nullable(formData.get(key))])),
    shareEmail: onOff("shareEmail"),
    sharePhone: onOff("sharePhone"),
  }, { participants: container.participants });
}

export async function signOutCurrentUser() {
  const session = await getSession();
  await clearSession();
  await endIdentityProviderSession(session);
  redirect("/login");
}

function nullable(value: FormDataEntryValue | null): string | null {
  const result = String(value ?? "").trim();
  return result || null;
}
