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

export function RosterUploadForm({ action }: { action: FormAction }) {
  const [state, formAction] = useActionState(action, initialFormState);
  const error = state.fieldErrors.file;
  return <form action={formAction} className="upload-form">
    <FormAlert state={state} />
    <div className="field">
      <label htmlFor="field-file">Attendee list (Excel or CSV)</label>
      <input id="field-file" type="file" name="file" accept=".xlsx,.xls,.csv" required aria-describedby={error ? "file-hint file-error" : "file-hint"}
        aria-invalid={error ? true : undefined} />
      <small id="file-hint" className="field-hint">Up to 10 MB and {LIMITS.rosterRows.toLocaleString("en")} rows. Needs an e-mail column. If a column says who is coming, only they are added.</small>
      {error && <small id="file-error" className="field-error">{error}</small>}
    </div>
    <SubmitButton pendingLabel="Importing…">Add people</SubmitButton>
  </form>;
}
