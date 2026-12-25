"use server";

import { redirect } from "next/navigation";
import { createEvent, importEventRoster, setEventStatus, updateEvent, type EventForm } from "../../src/application/use-cases/manage-event";
import { getContainer } from "../../src/composition/container";
import { Intent } from "../../src/domain/participant/intent";
import { LIMITS, ValidationError } from "../../src/domain/shared/validation";
import { runFormAction, type FormState } from "../../lib/form-state";
import { parseRosterWorkbook } from "../../src/lib/excel-importer";
import { getSession } from "../../lib/session";
import { sendInvitations, setAttendeeAccess } from "../../src/application/use-cases/manage-invitations";

const eventForm = (formData: FormData) => Object.fromEntries(
  ["name", "description", "startsAt", "endsAt", "venue"].map((key) => [key, String(formData.get(key) ?? "")])) as unknown as EventForm;

/** The signed-in organiser and the event in the address; the use case checks what they may do with it. */
async function organizerEvent(organizationSlug: string, eventSlug: string) {
  const session = await getSession();
  if (!session) throw new Error("Sign in as an organiser first");
  const container = getContainer();
  const event = await container.events.findBySlug(organizationSlug, eventSlug);
  if (!event) throw new Error("Event not found");
  return { session, container, event };
}

export async function createEventAction(organizationSlug: string, _state: FormState, formData: FormData): Promise<FormState> {
  return runFormAction(formData, async () => {
    const session = await getSession();
    if (!session) throw new Error("Sign in as an organiser first");
    const event = await createEvent({ ...eventForm(formData), organizationSlug, organizerId: session.attendeeId }, getContainer().events);
    redirect(`/orgs/${organizationSlug}/events/${event.slug}`);
  });
}

export async function importEventRosterAction(organizationSlug: string, eventSlug: string, _state: FormState, formData: FormData): Promise<FormState> {
  return runFormAction(formData, () => importRoster(organizationSlug, eventSlug, formData));
}

async function importRoster(organizationSlug: string, eventSlug: string, formData: FormData) {
  const { session, container, event } = await organizerEvent(organizationSlug, eventSlug);
  const file = formData.get("file");
  if (!(file instanceof File) || !file.size) throw new ValidationError("file", "Choose a roster file");
  if (file.size > LIMITS.rosterBytes) throw new ValidationError("file", "Roster files are limited to 10 MB");
  const { records, skipped, notConfirmed, repeatedPhones } = parseRosterWorkbook(await file.arrayBuffer());
  const result = await importEventRoster({ eventId: event.id, organizerId: session.attendeeId, records }, container.events, container.audit);
  const report = new URLSearchParams({
    imported: String(result.attached), skipped: String(skipped), unconfirmed: String(notConfirmed), already: String(result.alreadyOnRoster),
    kept: String(result.keptExisting), phones: String(result.phoneConflicts + repeatedPhones), left: String(result.optedOut),
  });
  redirect(`/orgs/${organizationSlug}/events/${eventSlug}/roster?${report}`);
}

export async function updateEventAction(organizationSlug: string, eventSlug: string, _state: FormState, formData: FormData): Promise<FormState> {
  return runFormAction(formData, async () => {
    const { session, container, event } = await organizerEvent(organizationSlug, eventSlug);
    await updateEvent({
      ...eventForm(formData),
      eventId: event.id,
      organizerId: session.attendeeId,
      timeZone: event.time_zone,
      intents: Object.values(Intent).filter((intent) => formData.get(`intent.${intent}`) === "on"),
      zones: String(formData.get("zones") ?? "").split(","),
    }, container.events, container.audit);
    redirect(`/orgs/${organizationSlug}/events/${eventSlug}/settings?saved=1`);
  });
}

export async function setEventStatusAction(organizationSlug: string, eventSlug: string, status: "open" | "closed", _state: FormState, formData: FormData): Promise<FormState> {
  return runFormAction(formData, async () => {
    if (status !== "open" && status !== "closed") throw new Error("Choose open or finished");
    const { session, container, event } = await organizerEvent(organizationSlug, eventSlug);
    await setEventStatus({ event, organizerId: session.attendeeId, status }, container.events, container.audit);
    redirect(`/orgs/${organizationSlug}/events/${eventSlug}`);
  });
}

/** Invites everyone never invited, or (with attendeeId) resends to one person. */
export async function sendInvitationsAction(organizationSlug: string, eventSlug: string, attendeeId: string | null, _state: FormState, formData: FormData): Promise<FormState> {
  return runFormAction(formData, async () => {
    const { session, container, event } = await organizerEvent(organizationSlug, eventSlug);
    const base = (process.env.APP_BASE_URL || "").replace(/\/$/, "");
    const result = await sendInvitations({
      eventId: event.id,
      organizerId: session.attendeeId,
      eventName: event.name,
      organizationName: event.organization_name,
      eventUrl: `${base}/e/${event.slug}`,
      attendeeId: attendeeId ?? undefined,
    }, container);
    redirect(`/orgs/${organizationSlug}/events/${eventSlug}/roster?invited=${result.sent}&failed=${result.failed}`);
  });
}

export async function setAttendeeAccessAction(organizationSlug: string, eventSlug: string, attendeeId: string, revoked: boolean, _state: FormState, formData: FormData): Promise<FormState> {
  return runFormAction(formData, async () => {
    const { session, container, event } = await organizerEvent(organizationSlug, eventSlug);
    await setAttendeeAccess({ eventId: event.id, organizerId: session.attendeeId, attendeeId, revoked }, container);
    redirect(`/orgs/${organizationSlug}/events/${eventSlug}/roster?access=${revoked ? "removed" : "restored"}`);
  });
}
