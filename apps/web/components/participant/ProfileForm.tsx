"use client";

import { useActionState } from "react";
import { initialFormState } from "@/lib/form-state";
import { intentLabel } from "@/src/domain/participant/intent";
import { LIMITS } from "@/src/domain/shared/validation";
import type { ProfileFormConfig } from "@/src/domain/participant/profile-form";
import { FormAlert, SelectField, SubmitButton, TextField, type FormAction } from "../ui/form";

export interface ProfileFormValues {
  name: string;
  designation: string | null;
  domain: string | null;
  aboutMe: string | null;
  selfDescription: string | null;
  mostImpressiveBuild: string | null;
  yearsOfExperience: number | null;
  interests: string[];
  intent: string;
  venueZone: string | null;
  visible: boolean;
  linkedinUrl: string | null;
  githubUrl: string | null;
  /** The person's own details, shown beside the switches that share them. */
  email: string | null;
  phone: string | null;
  shareEmail: boolean;
  sharePhone: boolean;
}

/** The participant profile, shaped by the event's profile form (labels, hidden and required fields). */
export default function ProfileForm({ action, profile, intents, zones, form }: {
  action: FormAction;
  profile: ProfileFormValues;
  intents: string[];
  zones: string[];
  form: ProfileFormConfig;
}) {
  const [state, formAction] = useActionState(action, initialFormState);
  const field = form.fields;
  const checked = (name: string, saved: boolean) => state.values["switches.submitted"] ? state.values[name] === "on" : saved;
  return <form action={formAction} className="stack">
    <FormAlert state={state} />
    <input type="hidden" name="switches.submitted" value="1" />

    <fieldset className="form-section">
      <legend>What brings you here</legend>
      <SelectField label="What are you looking for?" name="intent" state={state} defaultValue={profile.intent}
        options={intents.map((intent) => ({ value: intent, label: intentLabel(intent) }))} />
      {field.interests.shown && <TextField label={field.interests.label} name="interests" state={state} defaultValue={profile.interests.join(", ")}
        required={field.interests.required} placeholder="AI, product, climate" hint="Separate with commas. We use these to find what you share with people." />}
    </fieldset>

    <fieldset className="form-section">
      <legend>About you</legend>
      <TextField label="Name" name="name" state={state} defaultValue={profile.name} readOnly hint="From your registration" />
      {field.designation.shown && <TextField label={field.designation.label} name="designation" state={state} defaultValue={profile.designation}
        required={field.designation.required} maxLength={LIMITS.designation} />}
      {field.domain.shown && <TextField label={field.domain.label} name="domain" state={state} defaultValue={profile.domain}
        required={field.domain.required} maxLength={LIMITS.domain} />}
      {field.aboutMe.shown && <TextField label={field.aboutMe.label} name="aboutMe" state={state} defaultValue={profile.aboutMe}
        required={field.aboutMe.required} multiline maxLength={LIMITS.aboutMe} />}
      {field.selfDescription.shown && <TextField label={field.selfDescription.label} name="selfDescription" state={state} defaultValue={profile.selfDescription}
        required={field.selfDescription.required} multiline rows={2} maxLength={LIMITS.selfDescription} />}
      {field.mostImpressiveBuild.shown && <TextField label={field.mostImpressiveBuild.label} name="mostImpressiveBuild" state={state}
        defaultValue={profile.mostImpressiveBuild} required={field.mostImpressiveBuild.required} multiline rows={2} maxLength={LIMITS.mostImpressiveBuild}
        hint="People often start a conversation with this." />}
      {field.yearsOfExperience.shown && <TextField label={field.yearsOfExperience.label} name="yearsOfExperience" state={state}
        defaultValue={profile.yearsOfExperience} required={field.yearsOfExperience.required} type="number" min={0} max={LIMITS.yearsOfExperience} />}
      {zones.length > 0 && <SelectField label="Where can people find you?" name="venueZone" state={state} defaultValue={profile.venueZone}
        placeholder="Choose a place in the venue" options={zones.map((zone) => ({ value: zone, label: zone }))} />}
    </fieldset>

    <fieldset className="form-section">
      <legend>What you share</legend>
      <TextField label="LinkedIn" name="linkedinUrl" state={state} defaultValue={profile.linkedinUrl} placeholder="linkedin.com/in/your-name"
        hint="Attendees of this event can open it. Leave it empty to keep it off your profile." />
      <TextField label="GitHub" name="githubUrl" state={state} defaultValue={profile.githubUrl} placeholder="github.com/your-name" hint="Optional, shown the same way." />
      {profile.email && <Switch name="shareEmail" defaultChecked={checked("shareEmail", profile.shareEmail)}
        label="Share my e-mail with people I connect with" hint={profile.email} />}
      {profile.phone && <Switch name="sharePhone" defaultChecked={checked("sharePhone", profile.sharePhone)}
        label="Share my phone with people I connect with" hint={profile.phone} />}
      <Switch name="visible" defaultChecked={checked("visible", profile.visible)}
        label="Show my profile to other attendees" hint="Turned off, nobody new can find you or ask to meet you. Your connections stay." />
    </fieldset>

    <div className="form-actions"><SubmitButton pendingLabel="Saving your profile…">Save profile and see people</SubmitButton></div>
  </form>;
}

function Switch({ name, label, hint, defaultChecked }: { name: string; label: string; hint: string; defaultChecked: boolean }) {
  return <label className="switch">
    <input type="checkbox" name={name} defaultChecked={defaultChecked} />
    <span>{label}<small>{hint}</small></span>
  </label>;
}
