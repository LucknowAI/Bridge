"use client";

import { useActionState } from "react";
import { initialFormState } from "@/lib/form-state";
import { LABEL_LIMIT, PROFILE_FIELD_KEYS, PROFILE_FIELDS, type ProfileFormConfig } from "@/src/domain/participant/profile-form";
import { FormAlert, SubmitButton, type FormAction } from "../ui/form";

/** Organizer settings for the participant profile form: label, shown, required per field. */
export default function ProfileFormSettings({ action, form }: { action: FormAction; form: ProfileFormConfig }) {
  const [state, formAction] = useActionState(action, initialFormState);
  const value = (name: string, fallback: string) => state.values[name] ?? fallback;
  const checked = (name: string, fallback: boolean) => state.values[`${name}.submitted`] ? state.values[name] === "on" : fallback;
  return <form action={formAction} className="form-stack">
    <FormAlert state={state} />
    <div>{PROFILE_FIELD_KEYS.map((key) => {
      const setting = form.fields[key];
      const error = state.fieldErrors[`${key}.label`] ?? state.fieldErrors[`${key}.required`];
      return <div key={key} className="question">
        <div className="field">
          <label htmlFor={`form-${key}-label`}>{PROFILE_FIELDS[key].label}</label>
          <input id={`form-${key}-label`} name={`${key}.label`} defaultValue={value(`${key}.label`, setting.label)} maxLength={LABEL_LIMIT} aria-invalid={error ? true : undefined} />
          {error && <small className="field-error">{error}</small>}
        </div>
        <div className="question-switches">
          <input type="hidden" name={`${key}.shown.submitted`} value="1" />
          <input type="hidden" name={`${key}.required.submitted`} value="1" />
          <label className="switch"><input type="checkbox" name={`${key}.shown`} defaultChecked={checked(`${key}.shown`, setting.shown)} aria-label={`Ask ${setting.label}`} /><span>Ask</span></label>
          <label className="switch"><input type="checkbox" name={`${key}.required`} defaultChecked={checked(`${key}.required`, setting.required)} aria-label={`Require ${setting.label}`} /><span>Required</span></label>
        </div>
      </div>;
    })}</div>
    <p className="field-hint">Answers people already gave are kept when you turn a question off. Everyone is always asked for their name and what they are looking for.</p>
    <div className="form-actions"><SubmitButton pendingLabel="Saving…">Save questions</SubmitButton></div>
  </form>;
}
