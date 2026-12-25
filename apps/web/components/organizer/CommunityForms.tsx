"use client";

import { useActionState } from "react";
import { initialFormState } from "@/lib/form-state";
import type { OrganizerRole } from "@/src/domain/shared/organizer-permissions";
import { TEAM_ROLES } from "@/src/domain/shared/team-rules";
import { LIMITS } from "@/src/domain/shared/validation";
import { FormAlert, SelectField, SubmitButton, TextField, type FormAction } from "../ui/form";

export function CommunityDetailsForm({ action, community }: { action: FormAction; community: { name: string; city: string | null; website: string | null } }) {
  const [state, formAction] = useActionState(action, initialFormState);
  return <form action={formAction} className="form-stack">
    <FormAlert state={state} />
    <TextField label="Community or company" name="name" state={state} defaultValue={community.name} required maxLength={LIMITS.communityName} />
    <TextField label="City" name="city" state={state} defaultValue={community.city} required maxLength={LIMITS.city} />
    <TextField label="Website or LinkedIn page" name="website" state={state} defaultValue={community.website} maxLength={LIMITS.link} inputMode="url" placeholder="your-community.org" />
    <div className="form-actions"><SubmitButton pendingLabel="Saving…">Save</SubmitButton></div>
  </form>;
}

/** Roles the person may give, least first, so nobody is made an owner by a slip. */
const roleOptions = (byOwner: boolean) => (["organizer", "admin", ...(byOwner ? ["owner"] : [])] as OrganizerRole[])
  .map((role) => ({ value: role, label: `${TEAM_ROLES[role].can} (${TEAM_ROLES[role].label})` }));

export function AddTeamMemberForm({ action, byOwner }: { action: FormAction; byOwner: boolean }) {
  const [state, formAction] = useActionState(action, initialFormState);
  return <form action={formAction} className="form-stack">
    <FormAlert state={state} />
    <TextField label="E-mail" name="email" type="email" state={state} required placeholder="name@example.com" />
    <SelectField label="They can" name="role" state={state} defaultValue="organizer" options={roleOptions(byOwner)} />
    <div className="form-actions"><SubmitButton pendingLabel="Sending…">Send invitation</SubmitButton></div>
  </form>;
}

export function RoleForm({ action, role, byOwner }: { action: FormAction; role: OrganizerRole; byOwner: boolean }) {
  const [state, formAction] = useActionState(action, initialFormState);
  return <form action={formAction} className="form-stack">
    <FormAlert state={state} />
    <SelectField label="They can" name="role" state={state} defaultValue={role} options={roleOptions(byOwner)} />
    <div className="form-actions"><SubmitButton pendingLabel="Saving…">Save</SubmitButton></div>
  </form>;
}
