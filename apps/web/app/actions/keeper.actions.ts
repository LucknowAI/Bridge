"use server";

import { matchTotp, unsealStored } from "@match-maker/auth";
import { redirect } from "next/navigation";
import { getSession, setSession } from "../../lib/session";
import { runFormAction, type FormState } from "../../lib/form-state";
import { approveRequest, declineRequest, inviteCommunity, pauseCommunity, resumeCommunity } from "../../src/application/use-cases/keep-bridge";
import { getContainer } from "../../src/composition/container";
import { KEEPER_CODE_LIMIT, secondStepHolds } from "../../src/domain/shared/keeper-session";
import { ValidationError } from "../../src/domain/shared/validation";

const text = (formData: FormData, key: string) => String(formData.get(key) ?? "");

/** Every Keeper action checks the role and the second step again; a page being open proves nothing. */
async function asKeeper() {
  const session = await getSession();
  const container = getContainer();
  const keeper = session && await container.keepers.find(session.attendeeId);
  if (!session || !keeper) throw new Error("Only the Bridge team can do this");
  if (!secondStepHolds(session.keeperAt, keeper.confirmed_at)) redirect("/keepers/code");
  return { keeperId: session.attendeeId, container };
}

export async function keeperCodeAction(_state: FormState, formData: FormData): Promise<FormState> {
  return runFormAction(formData, async () => {
    const session = await getSession();
    const { keepers, limiter, audit } = getContainer();
    const keeper = session && await keepers.find(session.attendeeId);
    if (!session || !keeper?.secret) throw new Error("Only the Bridge team can do this");
    if (!(await limiter.consume(`keeper-code:${session.attendeeId}`, KEEPER_CODE_LIMIT.attempts, KEEPER_CODE_LIMIT.windowSeconds))) {
      throw new ValidationError("code", "Too many tries. Wait 15 minutes and try again");
    }
    const secret = await unsealStored(keeper.secret);
    const step = secret && matchTotp(secret, text(formData, "code").replace(/\s/g, ""));
    if (!step || !(await keepers.useStep(session.attendeeId, step))) {
      throw new ValidationError("code", "That code did not work. Wait for the next one in your app and try again");
    }
    await audit.record({ actorId: session.attendeeId, action: keeper.confirmed_at ? "keeper.signed_in" : "keeper.app_set_up" });
    const { iat: _iat, ...rest } = session;
    await setSession({ ...rest, keeperAt: Math.floor(Date.now() / 1000) });
    redirect("/keepers");
  });
}

export async function approveRequestAction(requestId: string, _state: FormState, formData: FormData): Promise<FormState> {
  return runFormAction(formData, async () => {
    const { container, keeperId } = await asKeeper();
    const { id } = await approveRequest({ requestId, keeperId }, container);
    redirect(`/keepers/communities/${id}?done=invited`);
  });
}

export async function declineRequestAction(requestId: string, _state: FormState, formData: FormData): Promise<FormState> {
  return runFormAction(formData, async () => {
    const { container, keeperId } = await asKeeper();
    await declineRequest({ requestId, keeperId, reason: text(formData, "reason") }, container);
    redirect("/keepers/requests?done=declined");
  });
}

export async function inviteCommunityAction(_state: FormState, formData: FormData): Promise<FormState> {
  return runFormAction(formData, async () => {
    const { container, keeperId } = await asKeeper();
    const { id } = await inviteCommunity({
      keeperId, form: { name: text(formData, "name"), city: text(formData, "city"), website: "", person: text(formData, "person"), email: text(formData, "email") },
    }, container);
    redirect(`/keepers/communities/${id}?done=invited`);
  });
}

export async function pauseCommunityAction(communityId: string, _state: FormState, formData: FormData): Promise<FormState> {
  return runFormAction(formData, async () => {
    const { container, keeperId } = await asKeeper();
    const community = await container.keepers.findCommunity(communityId);
    if (!community) throw new Error("Community not found");
    await pauseCommunity({ community, keeperId, typedName: text(formData, "typedName"), reason: text(formData, "reason") }, container);
    redirect(`/keepers/communities/${communityId}?done=paused`);
  });
}

export async function resumeCommunityAction(communityId: string, _state: FormState, formData: FormData): Promise<FormState> {
  return runFormAction(formData, async () => {
    const { container, keeperId } = await asKeeper();
    await resumeCommunity({ communityId, keeperId }, container);
    redirect(`/keepers/communities/${communityId}?done=resumed`);
  });
}
