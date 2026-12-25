"use client";

import Link from "next/link";
import { useActionState } from "react";
import { BRAND } from "@match-maker/brand";
import type { JoinState } from "@/app/actions/join.actions";
import { initialFormState } from "@/lib/form-state";
import { LIMITS } from "@/src/domain/shared/validation";
import { FormAlert, SubmitButton, TextField } from "./ui/form";

/** Asking to join: a few questions, a code to confirm the address, and what happens next. */
export default function JoinForm({ action, known }: {
  action: (state: JoinState, formData: FormData) => Promise<JoinState>;
  /** Someone signed in already; their address needs no code. */
  known: { name: string | null; email: string } | null;
}) {
  const [state, formAction] = useActionState(action, { ...initialFormState, step: "form", requestId: null, email: known?.email ?? "", delivered: true } satisfies JoinState);

  if (state.step === "sent") {
    return <>
      <h1>Request sent</h1>
      <p className="lede">We will e-mail <strong>{state.email}</strong>, usually within two days.</p>
      <section className="panel"><ol className="steps" style={{ marginTop: 0 }}>
        <li className="step-done"><div><strong>You asked to join</strong><p>Done.</p></div></li>
        <li><div><strong>The {BRAND.name} team checks it</strong><p>We may write to you if something is not clear.</p></div></li>
        <li><div><strong>You make your first event</strong><p>You get a link by e-mail.</p></div></li>
      </ol></section>
      <p className="form-actions" style={{ marginTop: 20 }}><Link className="btn btn-secondary" href="/">Go to the start</Link></p>
    </>;
  }

  if (state.step === "code") {
    return <form action={formAction} className="narrow">
      <h1>{state.delivered ? "Check your inbox" : "Enter your code"}</h1>
      <p className="lede">{state.delivered
        ? <>We sent a 6-digit code to <strong>{state.email}</strong>.</>
        : <>This test copy of {BRAND.name} does not send e-mail. Use your test code for <strong>{state.email}</strong>, or find the code in the server log.</>}</p>
      <div className="field" style={{ margin: "20px 0" }}>
        <input className="code-input" name="code" aria-label="Six-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required autoFocus
          aria-invalid={state.fieldErrors.code ? true : undefined} aria-describedby={state.fieldErrors.code ? "code-error" : undefined} />
        {state.fieldErrors.code && <small id="code-error" role="alert" className="field-error">{state.fieldErrors.code}</small>}
      </div>
      <div className="form-actions"><SubmitButton pendingLabel="Sending…">Send my request</SubmitButton></div>
      <p className="lede" style={{ marginTop: 20 }}>Nothing yet? <a href="/join">Start again</a></p>
    </form>;
  }

  return <>
    <h1>{BRAND.runYourEvent}</h1>
    <p className="lede">Tell us who you are. We reply by e-mail.</p>
    <form action={formAction} className="stack">
      <FormAlert state={state} />
      <div className="form-section">
        <TextField label="Your name" name="person" state={state} defaultValue={known?.name} required maxLength={LIMITS.personName} autoComplete="name" />
        <TextField label="E-mail" name="email" type="email" state={state} defaultValue={known?.email} readOnly={Boolean(known)} required autoComplete="email" />
        <TextField label="Community or company" name="name" state={state} required maxLength={LIMITS.communityName} autoComplete="organization" />
        <TextField label="City" name="city" state={state} required maxLength={LIMITS.city} />
        <TextField label="Website or LinkedIn page" name="website" state={state} required maxLength={LIMITS.link} inputMode="url" placeholder="linkedin.com/company/your-community" />
        <TextField label="Your next event" name="nextEvent" state={state} multiline rows={2} maxLength={LIMITS.nextEvent} placeholder="A founders' dinner in February, about 60 people." />
      </div>
      <div className="form-actions"><SubmitButton pendingLabel="Sending…">Ask to join</SubmitButton></div>
      <p className="field-hint">By going on you accept the <Link href="/terms" target="_blank">Terms</Link> and the <Link href="/privacy" target="_blank">Privacy Policy</Link>.</p>
    </form>
  </>;
}
