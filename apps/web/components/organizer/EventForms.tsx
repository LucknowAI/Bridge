"use client";

import { useActionState } from "react";
import { initialFormState } from "@/lib/form-state";
import { Intent, intentLabel } from "@/src/domain/participant/intent";
import { LIMITS } from "@/src/domain/shared/validation";
import { FormAlert, SelectField, SubmitButton, TextField, type FormAction } from "../ui/form";

export function NewEventForm({ action }: { action: FormAction }) {
  const [state, formAction] = useActionState(action, initialFormState);
  return <form action={formAction} className="form-stack">
    <FormAlert state={state} />
    <TextField label="Event name" name="name" state={state} required maxLength={LIMITS.eventName} placeholder="Builders Meetup" />
    <TextField label="Web address" name="slug" state={state} maxLength={LIMITS.eventSlug} placeholder="meetup-2026"
      hint="The last part of the event link. Leave it empty and we make one from the name." />
    <TextField label="Description" name="description" state={state} multiline maxLength={LIMITS.eventDescription} />
    <div className="form-actions"><SubmitButton pendingLabel="Creating event…">Create event</SubmitButton></div>
  </form>;
}

export function EventSetupForm({ action, event }: {
  action: FormAction;
  event: { name: string; description: string | null; status: string; intents: string[]; zones: string[] };
}) {
  const [state, formAction] = useActionState(action, initialFormState);
  return <form action={formAction} className="form-stack">
    <FormAlert state={state} />
    <TextField label="Event name" name="name" state={state} defaultValue={event.name} required maxLength={LIMITS.eventName} />
    <TextField label="Description" name="description" state={state} defaultValue={event.description} multiline maxLength={LIMITS.eventDescription} />
    <SelectField label="Who can use it" name="status" state={state} defaultValue={event.status} options={[
      { value: "draft", label: "Draft, only organisers" }, { value: "open", label: "Open to attendees" }, { value: "closed", label: "Finished, read only" },
    ]} />
    <fieldset className="checks">
      <legend>What people can come for</legend>
      <input type="hidden" name="intents.submitted" value="1" />
      {Object.values(Intent).map((intent) => <label key={intent} className="switch">
        <input type="checkbox" name={`intent.${intent}`} defaultChecked={state.values["intents.submitted"] ? state.values[`intent.${intent}`] === "on" : event.intents.includes(intent)} />
        <span>{intentLabel(intent)}</span>
      </label>)}
      {state.fieldErrors.intents && <p className="field-error">{state.fieldErrors.intents}</p>}
    </fieldset>
    <TextField label="Places inside the venue" name="zones" state={state} defaultValue={event.zones.join(", ")} placeholder="Main hall, Workshop room"
      hint="Separate with commas. On the day, two people who agreed to meet can tell each other which one they are at." />
    <div className="form-actions"><SubmitButton pendingLabel="Saving…">Save settings</SubmitButton></div>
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
      <small id="file-hint" className="field-hint">Up to 10 MB and {LIMITS.rosterRows.toLocaleString("en")} rows. Needs an e-mail column. If there is a registration status, only confirmed people are added.</small>
      {error && <small id="file-error" className="field-error">{error}</small>}
    </div>
    <SubmitButton pendingLabel="Importing…">Add people</SubmitButton>
  </form>;
}
