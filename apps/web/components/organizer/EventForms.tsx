"use client";

import { useActionState } from "react";
import { initialFormState, type FormState } from "@/lib/form-state";
import { Intent, intentLabel } from "@/src/domain/participant/intent";
import { LIMITS } from "@/src/domain/shared/validation";
import { FormAlert, SubmitButton, TextField, type FormAction } from "../ui/form";

export interface EventFormValues {
  name: string;
  description: string | null;
  /** As a date-and-time input holds them. */
  startsAt: string;
  endsAt: string;
  venue: string | null;
}

function EventFields({ state, event }: { state: FormState; event?: EventFormValues }) {
  return <>
    <TextField label="Event name" name="name" state={state} defaultValue={event?.name} required maxLength={LIMITS.eventName} />
    <TextField label="What is it about?" name="description" state={state} defaultValue={event?.description} required multiline maxLength={LIMITS.eventDescription} />
  </>;
}

function WhenAndWhereFields({ state, event }: { state: FormState; event?: EventFormValues }) {
  return <>
    <TextField label="Starts" name="startsAt" type="datetime-local" state={state} defaultValue={event?.startsAt} required />
    <TextField label="Ends" name="endsAt" type="datetime-local" state={state} defaultValue={event?.endsAt} required />
    <TextField label="Venue" name="venue" state={state} defaultValue={event?.venue} required maxLength={LIMITS.venue} hint="Write “Online” for an online event." />
  </>;
}

export function NewEventForm({ action }: { action: FormAction }) {
  const [state, formAction] = useActionState(action, initialFormState);
  return <form action={formAction} className="stack">
    <FormAlert state={state} />
    <fieldset className="form-section"><legend>The event</legend><EventFields state={state} /></fieldset>
    <fieldset className="form-section"><legend>When and where</legend><WhenAndWhereFields state={state} /></fieldset>
    <div className="form-actions"><SubmitButton pendingLabel="Creating event…">Create event</SubmitButton></div>
  </form>;
}

export function EventSettingsForm({ action, event }: { action: FormAction; event: EventFormValues & { intents: string[]; zones: string[] } }) {
  const [state, formAction] = useActionState(action, initialFormState);
  return <form action={formAction} className="stack">
    <FormAlert state={state} />
    <fieldset className="form-section"><legend>The event</legend><EventFields state={state} event={event} /><WhenAndWhereFields state={state} event={event} /></fieldset>
    <fieldset className="form-section">
      <legend>Places in the venue</legend>
      <TextField label="Places" name="zones" state={state} defaultValue={event.zones.join(", ")} placeholder="Main hall, Food area, Help desk"
        hint="Separate with commas. People use these to find each other." />
    </fieldset>
    <fieldset className="form-section" id="goals">
      <legend>What people can come for</legend>
      <input type="hidden" name="intents.submitted" value="1" />
      <div className="checks">
        {Object.values(Intent).map((intent) => <label key={intent} className="switch">
          <input type="checkbox" name={`intent.${intent}`} defaultChecked={state.values["intents.submitted"] ? state.values[`intent.${intent}`] === "on" : event.intents.includes(intent)} />
          <span>{intentLabel(intent)}</span>
        </label>)}
      </div>
      {state.fieldErrors.intents && <p className="field-error">{state.fieldErrors.intents}</p>}
    </fieldset>
    <div className="form-actions"><SubmitButton pendingLabel="Saving…">Save changes</SubmitButton></div>
  </form>;
}

export function AddPersonForm({ action, invites }: { action: FormAction; /** Whether they are e-mailed straight away. */ invites: boolean }) {
  const [state, formAction] = useActionState(action, initialFormState);
  return <form action={formAction} className="form-stack">
    <FormAlert state={state} />
    <TextField label="Name" name="name" state={state} required maxLength={LIMITS.personName} placeholder="Someone at the door" />
    <TextField label="E-mail" name="email" type="email" state={state} required placeholder="name@example.com" />
    <div className="form-actions"><SubmitButton pendingLabel="Adding…" look="secondary">{invites ? "Add and invite" : "Add"}</SubmitButton></div>
  </form>;
}

export function CorrectAddressForm({ action, email }: { action: FormAction; email: string }) {
  const [state, formAction] = useActionState(action, initialFormState);
  return <form action={formAction} className="form-stack">
    <FormAlert state={state} />
    <TextField label="E-mail" name="email" type="email" state={state} defaultValue={email} required />
    <div className="form-actions"><SubmitButton pendingLabel="Saving…">Save and invite again</SubmitButton></div>
  </form>;
}
