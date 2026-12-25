"use server";

import { redirect } from "next/navigation";
import { handleReport, hidePerson, leaveEvent } from "../../src/application/use-cases/participant-safety";
import { getContainer } from "../../src/composition/container";
import { assertEventAllows } from "../../src/domain/shared/event-lifecycle";
import { clearSession, endIdentityProviderSession, getSession } from "../../lib/session";
import { runFormAction, type FormState } from "../../lib/form-state";

async function attendeeAt(eventSlug: string) {
  const session = await getSession();
  if (!session) throw new Error("Sign in first");
  const container = getContainer();
  const event = await container.events.findByEventSlug(eventSlug);
  if (!event || !(await container.participants.hasEventAccess(event.id, session.attendeeId))) throw new Error("You are not registered for this event");
  return { session, container, event };
}

export async function hidePersonAction(eventSlug: string, hiddenId: string, _state: FormState, formData: FormData): Promise<FormState> {
  return runFormAction(formData, async () => {
    const { session, container, event } = await attendeeAt(eventSlug);
    assertEventAllows(event.status, "viewMatches");
    const tellOrganiser = formData.get("tellOrganiser") === "on";
    await hidePerson({ eventId: event.id, personId: session.attendeeId, hiddenId, tellOrganiser, message: String(formData.get("message") ?? "") }, container);
    redirect(`/e/${eventSlug}/connections?hidden=${tellOrganiser ? "reported" : "1"}`);
  });
}

export async function leaveEventAction(eventSlug: string, _state: FormState, formData: FormData): Promise<FormState> {
  return runFormAction(formData, async () => {
    const { session, container, event } = await attendeeAt(eventSlug);
    const { accountErased } = await leaveEvent({ eventId: event.id, attendeeId: session.attendeeId }, container);
    if (!accountErased) redirect("/my-events?left=1");
    await clearSession();
    await endIdentityProviderSession(session);
    redirect("/?left=1");
  });
}

export async function handleReportAction(organizationSlug: string, eventSlug: string, reportId: string, _state: FormState, formData: FormData): Promise<FormState> {
  return runFormAction(formData, async () => {
    const session = await getSession();
    if (!session) throw new Error("Sign in as an organiser first");
    const container = getContainer();
    const event = await container.events.findBySlug(organizationSlug, eventSlug);
    if (!event) throw new Error("Event not found");
    await handleReport({ eventId: event.id, organizerId: session.attendeeId, reportId }, container);
    redirect(`/orgs/${organizationSlug}/events/${eventSlug}/reports`);
  });
}
