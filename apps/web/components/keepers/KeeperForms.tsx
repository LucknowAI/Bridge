"use client";

import Link from "next/link";
import { useActionState } from "react";
import { initialFormState } from "@/lib/form-state";
import { LIMITS } from "@/src/domain/shared/validation";
import { FormAlert, SubmitButton, TextField, type FormAction } from "../ui/form";

export function CodeForm({ action }: { action: FormAction }) {
  const [state, formAction] = useActionState(action, initialFormState);
  const error = state.fieldErrors.code ?? state.error;
  return <form action={formAction} className="narrow">
    <div className="field" style={{ margin: "20px 0" }}>
      <input className="code-input" name="code" aria-label="Code from your authenticator app" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required autoFocus
        aria-invalid={error ? true : undefined} aria-describedby={error ? "code-error" : undefined} />
      {error && <small id="code-error" role="alert" className="field-error">{error}</small>}
    </div>
    <div className="form-actions"><SubmitButton pendingLabel="Checking…">Continue</SubmitButton></div>
  </form>;
}

export function DeclineForm({ action, back }: { action: FormAction; back: string }) {
  const [state, formAction] = useActionState(action, initialFormState);
  return <form action={formAction} className="stack">
    <FormAlert state={state} />
    <TextField label="Your reason" name="reason" state={state} required multiline maxLength={LIMITS.reportMessage} placeholder="We could not find anything about your community yet. Please send us a link to a past event." />
    <div className="choice-buttons"><SubmitButton pendingLabel="Sending…" look="danger">Decline and send</SubmitButton><Link className="btn btn-secondary" href={back}>Go back</Link></div>
  </form>;
}

export function InviteCommunityForm({ action }: { action: FormAction }) {
  const [state, formAction] = useActionState(action, initialFormState);
  return <form action={formAction} className="stack">
    <FormAlert state={state} />
    <div className="form-section">
      <TextField label="Community or company" name="name" state={state} required maxLength={LIMITS.communityName} />
      <TextField label="City" name="city" state={state} required maxLength={LIMITS.city} />
      <TextField label="Who runs it?" name="person" state={state} required maxLength={LIMITS.personName} />
      <TextField label="Their e-mail" name="email" type="email" state={state} required />
    </div>
    <div className="form-actions"><SubmitButton pendingLabel="Sending…">Send invitation</SubmitButton></div>
  </form>;
}

export function PauseForm({ action, name, back }: { action: FormAction; name: string; back: string }) {
  const [state, formAction] = useActionState(action, initialFormState);
  return <form action={formAction} className="stack">
    <FormAlert state={state} />
    <TextField label="Type the community name to go on" name="typedName" state={state} required placeholder={name} />
    <TextField label="Reason" name="reason" state={state} required multiline maxLength={LIMITS.reportMessage} hint="The owner gets this by e-mail." />
    <div className="choice-buttons"><SubmitButton pendingLabel="Pausing…" look="danger">Pause community</SubmitButton><Link className="btn btn-secondary" href={back}>Go back</Link></div>
  </form>;
}
