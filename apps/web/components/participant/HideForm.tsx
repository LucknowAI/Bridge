"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { initialFormState } from "@/lib/form-state";
import { LIMITS } from "@/src/domain/shared/validation";
import { FormAlert, SubmitButton, TextField, type FormAction } from "../ui/form";

/** Hide someone, with the choice of telling the organiser why. */
export default function HideForm({ action, name, back }: { action: FormAction; name: string; back: string }) {
  const [state, formAction] = useActionState(action, initialFormState);
  const [telling, setTelling] = useState(false);
  return <form action={formAction} className="stack">
    <FormAlert state={state} />
    <label className="switch">
      <input key={String(telling)} type="checkbox" name="tellOrganiser" defaultChecked={telling} onChange={(event) => setTelling(event.target.checked)} />
      <span>Also tell the organiser<small>They see your name and what you write. They do not see your other connections.</small></span>
    </label>
    {telling && <TextField label="What happened?" name="message" state={state} required multiline maxLength={LIMITS.reportMessage} />}
    <div className="choice-buttons">
      <SubmitButton pendingLabel="Hiding…" look="danger">{`Hide ${name}`}</SubmitButton>
      <Link className="btn btn-secondary" href={back}>Go back</Link>
    </div>
  </form>;
}
