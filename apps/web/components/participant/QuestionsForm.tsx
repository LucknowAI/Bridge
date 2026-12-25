"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { initialFormState } from "@/lib/form-state";
import { intentLabel } from "@/src/domain/participant/intent";
import { FIELD_CHOICES, fieldChoice, INTEREST_CHOICES, OTHER_FIELD, QUESTIONS } from "@/src/domain/participant/profile-questions";
import type { ProfileLinks } from "@/src/domain/participant/profile-links";
import { LIMITS } from "@/src/domain/shared/validation";
import LinkFields from "./LinkFields";
import { ChoiceField, FormAlert, SubmitButton, TextField, type FormAction } from "../ui/form";

const asOption = (value: string) => ({ value, label: value });

/** What someone answers on their first visit. Everything else can wait for the profile page. */
export default function QuestionsForm({ action, intents, known }: {
  action: FormAction;
  /** The goals this event offers. */
  intents: string[];
  /** What the registration list already told us. */
  known: { designation: string | null; domain: string | null; askMeAbout: string | null; aboutMe: string | null; links: ProfileLinks };
}) {
  const [state, formAction] = useActionState(action, initialFormState);
  const field = fieldChoice(known.domain);
  const [chosenField, setChosenField] = useState(field.choice);
  return <form action={formAction} className="stack">
    <FormAlert state={state} />
    <div className="form-section questions">
      <ChoiceField legend={`1. ${QUESTIONS.intent.label}`} name="intent" state={state} selected={[]} options={intents.map((value) => ({ value, label: intentLabel(value) }))} />
      <TextField label={`2. ${QUESTIONS.designation.label}`} name="designation" state={state} defaultValue={known.designation} hint={QUESTIONS.designation.hint}
        maxLength={LIMITS.designation} autoComplete="organization-title" />
      <ChoiceField legend={`3. ${QUESTIONS.domain.label}`} name="domain" state={state} selected={[field.choice]} onChoose={setChosenField}
        options={[...FIELD_CHOICES.map(asOption), { value: OTHER_FIELD, label: "Something else" }]} />
      {chosenField === OTHER_FIELD && <TextField label="Which field?" name="domainOther" state={state} defaultValue={field.other} maxLength={LIMITS.domain} />}
      <ChoiceField legend={`4. ${QUESTIONS.interests.label}`} name="interests" state={state} multiple selected={[]} options={INTEREST_CHOICES.map(asOption)} />
      <TextField label={`5. ${QUESTIONS.mostImpressiveBuild.label}`} name="mostImpressiveBuild" state={state} defaultValue={known.askMeAbout}
        hint={QUESTIONS.mostImpressiveBuild.hint} maxLength={LIMITS.mostImpressiveBuild} />
    </div>
    <fieldset className="form-section">
      <legend>Your links</legend>
      <p className="field-hint">Optional. Attendees of this event can open them.</p>
      <LinkFields state={state} links={known.links} />
    </fieldset>
    {/* Registered with a longer introduction: keep it, and they can change it on the profile page. */}
    {known.aboutMe && <input type="hidden" name="aboutMe" value={known.aboutMe} />}
    <div className="form-actions"><SubmitButton pendingLabel="Finding your people…">See who to meet</SubmitButton></div>
    <p className="field-hint">Filled in from your registration where we could. You can change it all later.</p>
    <p className="field-hint">By going on you accept the <Link href="/terms" target="_blank">Terms</Link> and the <Link href="/privacy" target="_blank">Privacy Policy</Link>.</p>
  </form>;
}
