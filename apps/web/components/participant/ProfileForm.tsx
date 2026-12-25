"use client";

import { useActionState, useState } from "react";
import { initialFormState } from "@/lib/form-state";
import { intentLabel } from "@/src/domain/participant/intent";
import { FIELD_CHOICES, fieldChoice, OTHER_FIELD, QUESTIONS } from "@/src/domain/participant/profile-questions";
import type { ProfileLinks } from "@/src/domain/participant/profile-links";
import { LIMITS } from "@/src/domain/shared/validation";
import LinkFields from "./LinkFields";
import { FormAlert, SelectField, SubmitButton, TextField, type FormAction } from "../ui/form";

export interface ProfileFormValues {
  name: string;
  designation: string | null;
  domain: string | null;
  aboutMe: string | null;
  askMeAbout: string | null;
  interests: string[];
  intent: string;
  visible: boolean;
  links: ProfileLinks;
  /** The person's own details, shown beside the switches that share them. */
  email: string | null;
  phone: string | null;
  shareEmail: boolean;
  sharePhone: boolean;
}

/** The saved profile, open to change at any time while the event is on. */
export default function ProfileForm({ action, profile, intents }: { action: FormAction; profile: ProfileFormValues; intents: string[] }) {
  const [state, formAction] = useActionState(action, initialFormState);
  const field = fieldChoice(profile.domain);
  const [chosenField, setChosenField] = useState(field.choice);
  const checked = (name: string, saved: boolean) => state.values["switches.submitted"] ? state.values[name] === "on" : saved;
  return <form action={formAction} className="stack">
    <FormAlert state={state} />
    <input type="hidden" name="switches.submitted" value="1" />

    <fieldset className="form-section">
      <legend>What brings you here</legend>
      <SelectField label={QUESTIONS.intent.label} name="intent" state={state} defaultValue={intents.includes(profile.intent) ? profile.intent : intents[0]}
        options={intents.map((intent) => ({ value: intent, label: intentLabel(intent) }))} />
      <TextField label="Interests" name="interests" state={state} defaultValue={profile.interests.join(", ")} required
        placeholder="AI, product, climate" hint="Separate with commas." />
    </fieldset>

    <fieldset className="form-section">
      <legend>About you</legend>
      <TextField label="Name" name="name" state={state} defaultValue={profile.name} readOnly hint="From your registration" />
      <TextField label={QUESTIONS.designation.label} name="designation" state={state} defaultValue={profile.designation} required maxLength={LIMITS.designation} />
      <SelectField label={QUESTIONS.domain.label} name="domain" state={state} defaultValue={field.choice} required placeholder="Choose one" onChoose={setChosenField}
        options={[...FIELD_CHOICES.map((value) => ({ value, label: value })), { value: OTHER_FIELD, label: "Something else" }]} />
      {chosenField === OTHER_FIELD && <TextField label="Which field?" name="domainOther" state={state} defaultValue={field.other} required maxLength={LIMITS.domain} />}
      <TextField label={QUESTIONS.mostImpressiveBuild.label} name="mostImpressiveBuild" state={state} defaultValue={profile.askMeAbout} required
        maxLength={LIMITS.mostImpressiveBuild} />
      <TextField label={QUESTIONS.aboutMe.label} name="aboutMe" state={state} defaultValue={profile.aboutMe} multiline maxLength={LIMITS.aboutMe} hint={QUESTIONS.aboutMe.hint} />
    </fieldset>

    <fieldset className="form-section">
      <legend>What you share</legend>
      <p className="field-hint">Attendees of this event can open your links. Leave one empty to keep it off your profile.</p>
      <LinkFields state={state} links={profile.links} />
      {profile.email && <Switch name="shareEmail" defaultChecked={checked("shareEmail", profile.shareEmail)}
        label="Share my e-mail with people I connect with" hint={profile.email} />}
      {profile.phone && <Switch name="sharePhone" defaultChecked={checked("sharePhone", profile.sharePhone)}
        label="Share my phone with people I connect with" hint={profile.phone} />}
      <Switch name="visible" defaultChecked={checked("visible", profile.visible)}
        label="Show my profile to other attendees" hint="Turned off, nobody new can find you or ask to meet you." />
    </fieldset>

    <div className="form-actions"><SubmitButton pendingLabel="Saving your profile…">Save profile</SubmitButton></div>
  </form>;
}

function Switch({ name, label, hint, defaultChecked }: { name: string; label: string; hint: string; defaultChecked: boolean }) {
  return <label className="switch">
    <input key={String(defaultChecked)} type="checkbox" name={name} defaultChecked={defaultChecked} />
    <span>{label}<small>{hint}</small></span>
  </label>;
}
