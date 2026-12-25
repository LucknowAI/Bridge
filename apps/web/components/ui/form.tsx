"use client";

import { useActionState, useEffect, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { initialFormState, type FormState } from "@/lib/form-state";

type ButtonLook = "secondary" | "danger";

export type FormAction = (state: FormState, formData: FormData) => Promise<FormState>;

/** Disabled while its form is submitting, so a slow save cannot be sent twice. */
export function SubmitButton({ children, pendingLabel, look }: { children: ReactNode; pendingLabel: string; look?: ButtonLook }) {
  const { pending } = useFormStatus();
  return <button type="submit" className={look ? `btn btn-${look}` : "btn"} disabled={pending} aria-busy={pending}>
    {pending ? pendingLabel : children}
  </button>;
}

/** Form-level error, announced when it appears. Moves to the first wrong field, which may be off screen. */
export function FormAlert({ state }: { state: FormState }) {
  useEffect(() => {
    if (Object.keys(state.fieldErrors).length) document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [state]);
  return state.error ? <p role="alert" className="form-alert">{state.error}</p> : null;
}

interface FieldProps {
  label: string;
  name: string;
  state: FormState;
  defaultValue?: string | number | null;
  hint?: string;
  required?: boolean;
}

function fieldAria(name: string, state: FormState, hint?: string) {
  const error = state.fieldErrors[name];
  const describedBy = [hint && `${name}-hint`, error && `${name}-error`].filter(Boolean).join(" ") || undefined;
  return { error, props: { id: `field-${name}`, name, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy } };
}

function FieldShell({ label, name, hint, error, required, children }: { label: string; name: string; hint?: string; error?: string; required?: boolean; children: ReactNode }) {
  return <div className="field">
    <label htmlFor={`field-${name}`}>{label}{required && <span aria-hidden="true"> *</span>}</label>
    {children}
    {hint && <small id={`${name}-hint`} className="field-hint">{hint}</small>}
    {error && <small id={`${name}-error`} className="field-error">{error}</small>}
  </div>;
}

/** Text input or textarea that keeps the submitted value after a rejected save. */
export function TextField({ label, name, state, defaultValue, hint, required, multiline, rows, ...input }: FieldProps & {
  multiline?: boolean;
  rows?: number;
  maxLength?: number;
  type?: "text" | "email" | "number" | "datetime-local";
  min?: number;
  max?: number;
  placeholder?: string;
  autoComplete?: string;
  inputMode?: "url";
  readOnly?: boolean;
}) {
  const { error, props } = fieldAria(name, state, hint);
  const value = state.values[name] ?? (defaultValue == null ? "" : String(defaultValue));
  return <FieldShell label={label} name={name} hint={hint} error={error} required={required}>
    {multiline
      ? <textarea {...props} defaultValue={value} rows={rows ?? 3} required={required} maxLength={input.maxLength} placeholder={input.placeholder} />
      : <input {...props} {...input} defaultValue={value} required={required} />}
  </FieldShell>;
}

export function SelectField({ label, name, state, defaultValue, hint, required, options, placeholder, onChoose }: FieldProps & {
  options: Array<{ value: string; label: string }>;
  placeholder?: string;
  onChoose?: (value: string) => void;
}) {
  const { error, props } = fieldAria(name, state, hint);
  const value = state.values[name] ?? String(defaultValue ?? "");
  return <FieldShell label={label} name={name} hint={hint} error={error} required={required}>
    {/* React resets a select to its first default after a rejected save; a new key keeps the choice. */}
    <select {...props} key={value} defaultValue={value} required={required} onChange={(event) => onChoose?.(event.target.value)}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
  </FieldShell>;
}

/**
 * Pick one (radio) or several (checkbox) of a short list, as large round
 * buttons. Several are sent as `name.choice`, so each keeps its tick after a
 * rejected save.
 */
export function ChoiceField({ legend, name, state, options, selected, multiple, hint, onChoose }: {
  legend: string;
  name: string;
  state: FormState;
  options: ReadonlyArray<{ value: string; label: string }>;
  selected: readonly string[];
  multiple?: boolean;
  hint?: string;
  onChoose?: (value: string) => void;
}) {
  const error = state.fieldErrors[name];
  const describedBy = [hint && `${name}-hint`, error && `${name}-error`].filter(Boolean).join(" ") || undefined;
  const isOn = (value: string) => {
    if (multiple) return state.values[`${name}.submitted`] ? state.values[`${name}.${value}`] === "on" : selected.includes(value);
    return state.values[name] !== undefined ? state.values[name] === value : selected.includes(value);
  };
  return <fieldset className="choices" aria-describedby={describedBy}>
    <legend>{legend}</legend>
    {multiple && <input type="hidden" name={`${name}.submitted`} value="1" />}
    {options.map(({ value, label }) => <label key={value} className="choice">
      <input key={String(isOn(value))} type={multiple ? "checkbox" : "radio"} name={multiple ? `${name}.${value}` : name} value={multiple ? "on" : value}
        defaultChecked={isOn(value)} aria-invalid={error ? true : undefined} onChange={() => onChoose?.(value)} />
      {label}
    </label>)}
    {hint && <small id={`${name}-hint`} className="field-hint">{hint}</small>}
    {error && <small id={`${name}-error`} className="field-error">{error}</small>}
  </fieldset>;
}

/** A small form (one button, maybe one control) that shows its own error inline. */
export function ActionForm({ action, label, pendingLabel, look, hidden, children }: {
  action: FormAction;
  label: string;
  pendingLabel: string;
  look?: ButtonLook;
  hidden?: Record<string, string>;
  children?: ReactNode;
}) {
  const [state, formAction] = useActionState(action, initialFormState);
  // No fields to highlight here, so show the field's own message.
  const message = Object.values(state.fieldErrors)[0] ?? state.error;
  return <form action={formAction} className="action-form">
    {Object.entries(hidden ?? {}).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
    {children}
    <SubmitButton pendingLabel={pendingLabel} look={look}>{label}</SubmitButton>
    {message && <p role="alert" className="field-error">{message}</p>}
  </form>;
}
