"use server";

import { redirect } from "next/navigation";
import { addTeamMember, changeTeamMember, inviteTeamMemberAgain, updateCommunity } from "../../src/application/use-cases/manage-community";
import { getContainer } from "../../src/composition/container";
import { getSession } from "../../lib/session";
import { runFormAction, type FormState } from "../../lib/form-state";

/** The signed-in person and the community in the address; the use case checks their role in it. */
async function asMember(orgSlug: string) {
  const session = await getSession();
  if (!session) throw new Error("Sign in as an organiser first");
  const container = getContainer();
  const community = await container.communities.findBySlug(orgSlug);
  if (!community) throw new Error("Community not found");
  return { community, actorId: session.attendeeId, container };
}

const text = (formData: FormData, key: string) => String(formData.get(key) ?? "");

export async function updateCommunityAction(orgSlug: string, _state: FormState, formData: FormData): Promise<FormState> {
  return runFormAction(formData, async () => {
    const { container, ...by } = await asMember(orgSlug);
    await updateCommunity({ ...by, form: { name: text(formData, "name"), city: text(formData, "city"), website: text(formData, "website") } }, container);
    redirect(`/orgs/${orgSlug}/community?done=saved`);
  });
}

export async function addTeamMemberAction(orgSlug: string, _state: FormState, formData: FormData): Promise<FormState> {
  return runFormAction(formData, async () => {
    const { container, ...by } = await asMember(orgSlug);
    await addTeamMember({ ...by, email: text(formData, "email"), role: text(formData, "role") }, container);
    redirect(`/orgs/${orgSlug}/community?done=invited`);
  });
}

export async function inviteTeamMemberAgainAction(orgSlug: string, memberId: string, _state: FormState, formData: FormData): Promise<FormState> {
  return runFormAction(formData, async () => {
    const { container, ...by } = await asMember(orgSlug);
    await inviteTeamMemberAgain({ ...by, memberId }, container);
    redirect(`/orgs/${orgSlug}/community?done=invited`);
  });
}

export async function changeRoleAction(orgSlug: string, memberId: string, _state: FormState, formData: FormData): Promise<FormState> {
  return runFormAction(formData, async () => {
    const { container, ...by } = await asMember(orgSlug);
    await changeTeamMember({ ...by, memberId, role: text(formData, "role") }, container);
    redirect(`/orgs/${orgSlug}/community?done=changed`);
  });
}

export async function removeTeamMemberAction(orgSlug: string, memberId: string, _state: FormState, formData: FormData): Promise<FormState> {
  return runFormAction(formData, async () => {
    const { container, ...by } = await asMember(orgSlug);
    await changeTeamMember({ ...by, memberId, role: null }, container);
    redirect(`/orgs/${orgSlug}/community?done=removed`);
  });
}
