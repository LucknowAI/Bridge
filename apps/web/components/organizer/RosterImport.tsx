"use client";

import { startTransition, useActionState, useState } from "react";
import { initialFormState } from "@/lib/form-state";
import type { RosterPreview } from "@/app/actions/organizer.actions";
import { ROSTER_FIELDS, type RosterField } from "@/src/domain/participant/roster-columns";
import { FormAlert, type FormAction } from "../ui/form";
import { Stats } from "./OrganizerShell";

type Check = (formData: FormData) => Promise<{ preview: RosterPreview | null; error: string | null }>;

/**
 * Adding a list in two steps: read it and show what would happen, then add.
 * The file stays in the browser in between; nothing is stored until the end.
 */
export default function RosterImport({ check, add }: { check: Check; add: FormAction }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<RosterPreview | null>(null);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [state, addAction, adding] = useActionState(add, initialFormState);

  async function read(chosen: File, columns?: Array<RosterField | null>) {
    setBusy(true);
    setError("");
    const form = new FormData();
    form.set("file", chosen);
    if (columns) form.set("columns", JSON.stringify(columns));
    try {
      const answer = await check(form);
      // A wrong choice of columns keeps the last good answer on screen, with the reason.
      if (answer.preview) setPreview(answer.preview);
      setError(answer.error ?? "");
    } catch {
      setError("That did not work. Check your connection and try again.");
    }
    setBusy(false);
  }

  function submit() {
    if (!file || !preview) return;
    const form = new FormData();
    form.set("file", file);
    form.set("columns", JSON.stringify(preview.columns.map((column) => column.field)));
    if (consent) form.set("consent", "on");
    startTransition(() => addAction(form));
  }

  if (!file || !preview) {
    return <>
      <h1>Add your list</h1>
      <p className="lede">Excel or CSV, from any registration tool. You check it before anyone is added.</p>
      <form className="stack" onSubmit={(event) => { event.preventDefault(); if (file) read(file); }}>
        <div className="form-section">
          <div className="field">
            <label htmlFor="field-file">Excel or CSV file</label>
            <input id="field-file" type="file" accept=".xlsx,.xls,.csv" required aria-describedby="file-hint" onChange={(event) => { setFile(event.target.files?.[0] ?? null); setError(""); }} />
            <small id="file-hint" className="field-hint">It only needs an e-mail column. Up to 10 MB.</small>
          </div>
          {error && <p role="alert" className="form-alert">{error}</p>}
          <div className="form-actions"><button className="btn" disabled={busy} aria-busy={busy}>{busy ? "Reading…" : "Check the list"}</button></div>
        </div>
      </form>
    </>;
  }

  const setField = (index: number, value: string) =>
    read(file, preview.columns.map((column, at) => at === index ? (value || null) as RosterField | null : column.field));
  return <>
    <h1>Check the list</h1>
    <p className="lede">{file.name}, {preview.rows} {preview.rows === 1 ? "row" : "rows"}. Nobody is added yet.</p>
    <div role="status"><Stats items={[["Ready to add", preview.ready], ["Said they are not coming", preview.notComing], ["Already on the list", preview.alreadyOnList], ["Need fixing", preview.problems.length]]} /></div>
    {preview.left > 0 && <p className="lede" style={{ marginTop: 12 }}>{preview.left} left this event and asked for their details to be deleted, so they are not added.</p>}
    {(error || state.error) && <div style={{ marginTop: 16 }}>{error ? <p role="alert" className="form-alert">{error}</p> : <FormAlert state={state} />}</div>}

    <section className="panel">
      <h2>Your columns</h2>
      <p className="lede">We matched them for you. Change any that look wrong.</p>
      <div className="form-grid">
        {preview.columns.map((column, index) => <div key={index} className="field">
          <label htmlFor={`column-${index}`}>{column.header || `Column ${index + 1}`}</label>
          <select id={`column-${index}`} value={column.field ?? ""} disabled={busy} onChange={(event) => setField(index, event.target.value)}>
            <option value="">Leave out</option>
            {Object.entries(ROSTER_FIELDS).map(([field, label]) => <option key={field} value={field}>{label}</option>)}
          </select>
        </div>)}
      </div>
    </section>

    {preview.problems.length > 0 && <section className="panel">
      <h2>Need fixing</h2>
      <ul className="todo">{preview.problems.map((item) => <li key={item.row}><div><strong>Row {item.row}{item.name && `, ${item.name}`}</strong><p>{item.problem}</p></div></li>)}</ul>
      <p className="lede" style={{ marginTop: 16 }}>Fix them in your file and add it again, or go on without them.</p>
    </section>}

    <section className="panel">
      <h2>Before you add them</h2>
      <label className="switch">
        <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
        <span>They registered for this event and know they may be introduced to each other.</span>
      </label>
      {state.fieldErrors.consent && !consent && <p role="alert" className="field-error">{state.fieldErrors.consent}</p>}
      <div className="choice-buttons">
        <button type="button" className="btn" disabled={busy || adding || !preview.ready || !consent} aria-busy={adding} onClick={submit}>
          {adding ? "Adding…" : `Add ${preview.ready} ${preview.ready === 1 ? "person" : "people"}`}
        </button>
        <button type="button" className="btn btn-secondary" disabled={adding} onClick={() => { setFile(null); setPreview(null); setConsent(false); setError(""); }}>Choose another file</button>
      </div>
    </section>
  </>;
}
