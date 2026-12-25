"use server";

import { redirect } from "next/navigation";
import { authorizeOrganizer, createEvent, importEventRoster, setEventStatus, updateEvent, type EventForm } from "../../src/application/use-cases/manage-event";
import { getContainer } from "../../src/composition/container";
import { Intent } from "../../src/domain/participant/intent";
import { LIMITS, ValidationError } from "../../src/domain/shared/validation";
import { runFormAction, userMessage, type FormState } from "../../lib/form-state";
import { ROSTER_FIELDS, type RosterField } from "../../src/domain/participant/roster-columns";
import { readRosterFile, type RosterFile } from "../../src/lib/roster-file";
import { getSession } from "../../lib/session";
import { addAttendee, correctAddress, inviteAttendees, remindAttendees, setAttendeeAccess } from "../../src/application/use-cases/manage-invitations";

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

async function rosterFile(formData: FormData) {
  const file = formData.get("file");
  if (!(file instanceof File) || !file.size) throw new ValidationError("file", "Choose a file");
  if (file.size > LIMITS.rosterBytes) throw new ValidationError("file", "A list can be up to 10 MB");
  const chosen = String(formData.get("columns") ?? "");
  const fields = chosen ? (JSON.parse(chosen) as unknown[]).map((field) => typeof field === "string" && field in ROSTER_FIELDS ? field as RosterField : null) : undefined;
  return readRosterFile(await file.arrayBuffer(), fields);
}

export interface RosterPreview {
  rows: number;
  ready: number;
  notComing: number;
  alreadyOnList: number;
  left: number;
  columns: RosterFile["columns"];
  problems: RosterFile["problems"];
}

/** Reads a list and says what would happen. Nothing is stored. */
export async function checkRosterAction(organizationSlug: string, eventSlug: string, formData: FormData): Promise<{ preview: RosterPreview; error: null } | { preview: null; error: string }> {
  try {
    const { session, container, event } = await organizerEvent(organizationSlug, eventSlug);
    await authorizeOrganizer(container.events, event.id, session.attendeeId, "importRoster");
    const { records, problems, notComing, columns } = await rosterFile(formData);
    const { onList, optedOut } = await container.events.checkEmails(event.id, records.map((record) => record.email));
    return {
      error: null,
      preview: {
        rows: records.length + problems.length + notComing, ready: records.length - onList - optedOut, notComing, alreadyOnList: onList, left: optedOut, columns,
        problems: problems.slice(0, 50),
      },
    };
  } catch (error) {
    return { preview: null, error: userMessage(error, "This file could not be checked. Please try again.") };
  }
}

export async function importEventRosterAction(organizationSlug: string, eventSlug: string, _state: FormState, formData: FormData): Promise<FormState> {
  return runFormAction(formData, async () => {
    const { session, container, event } = await organizerEvent(organizationSlug, eventSlug);
    await authorizeOrganizer(container.events, event.id, session.attendeeId, "importRoster");
    if (formData.get("consent") !== "on") throw new ValidationError("consent", "Tick this before you add them");
    const { records, problems, notComing, repeatedPhones } = await rosterFile(formData);
    if (!records.length) throw new ValidationError("file", "Nobody in this list can be added");
    const result = await importEventRoster({ eventId: event.id, organizerId: session.attendeeId, records }, container.events, container.audit);
    const report = new URLSearchParams({
      imported: String(result.attached), skipped: String(problems.length), unconfirmed: String(notComing), already: String(result.alreadyOnRoster),
      kept: String(result.keptExisting), phones: String(result.phoneConflicts + repeatedPhones), left: String(result.optedOut),
    });
    redirect(`/orgs/${organizationSlug}/events/${eventSlug}/roster?${report}`);
  });
}

export async function addAttendeeAction(organizationSlug: string, eventSlug: string, _state: FormState, formData: FormData): Promise<FormState> {
  return runFormAction(formData, async () => {
    const { session, container, event } = await organizerEvent(organizationSlug, eventSlug);
    const { invited } = await addAttendee({ event, organizerId: session.attendeeId, name: String(formData.get("name") ?? ""), email: String(formData.get("email") ?? "") }, container);
    redirect(`/orgs/${organizationSlug}/events/${eventSlug}/roster?added=${invited ? "invited" : "1"}`);
  });
}

export async function correctAddressAction(organizationSlug: string, eventSlug: string, attendeeId: string, _state: FormState, formData: FormData): Promise<FormState> {
  return runFormAction(formData, async () => {
    const { session, container, event } = await organizerEvent(organizationSlug, eventSlug);
    const id = await correctAddress({ event, organizerId: session.attendeeId, attendeeId, email: String(formData.get("email") ?? "") }, container);
    redirect(`/orgs/${organizationSlug}/events/${eventSlug}/roster/${id}?done=invited`);
  });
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
    if (status === "open" && formData.get("invite") === "on") {
      await inviteAttendees({ event: { ...event, status }, organizerId: session.attendeeId }, container);
    }
    redirect(`/orgs/${organizationSlug}/events/${eventSlug}`);
  });
}

/** Invites everyone never invited, or (with attendeeId) one person again. */
export async function sendInvitationsAction(organizationSlug: string, eventSlug: string, attendeeId: string | null, _state: FormState, formData: FormData): Promise<FormState> {
  return runFormAction(formData, async () => {
    const { session, container, event } = await organizerEvent(organizationSlug, eventSlug);
    const queued = await inviteAttendees({ event, organizerId: session.attendeeId, attendeeId: attendeeId ?? undefined }, container);
    const roster = `/orgs/${organizationSlug}/events/${eventSlug}/roster`;
    redirect(attendeeId ? `${roster}/${attendeeId}?done=invited` : `${roster}?invited=${queued}`);
  });
}

export async function remindAttendeesAction(organizationSlug: string, eventSlug: string, _state: FormState, formData: FormData): Promise<FormState> {
  return runFormAction(formData, async () => {
    const { session, container, event } = await organizerEvent(organizationSlug, eventSlug);
    const queued = await remindAttendees({ event, organizerId: session.attendeeId }, container);
    redirect(`/orgs/${organizationSlug}/events/${eventSlug}/roster?reminded=${queued}`);
  });
}

export async function setAttendeeAccessAction(organizationSlug: string, eventSlug: string, attendeeId: string, revoked: boolean, _state: FormState, formData: FormData): Promise<FormState> {
  return runFormAction(formData, async () => {
    const { session, container, event } = await organizerEvent(organizationSlug, eventSlug);
    await setAttendeeAccess({ eventId: event.id, organizerId: session.attendeeId, attendeeId, revoked }, container);
    redirect(`/orgs/${organizationSlug}/events/${eventSlug}/roster/${attendeeId}?done=${revoked ? "removed" : "restored"}`);
  });
}
