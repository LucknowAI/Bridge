import { boundedText, checkAll, emailAddress, LIMITS, ValidationError } from "../../domain/shared/validation";
import { slugify } from "../../domain/shared/value-objects";
import type { AuditLog } from "../ports/audit-log";
import type { CommunityOverview, JoinDetails, KeeperRepository } from "../ports/keeper-repository";
import { communityChecks, type CommunityForm } from "./manage-community";

/**
 * What Bridge Keepers do. Callers have checked that the person is a Keeper
 * who passed the second sign-in step (see requireKeeper).
 */
interface Dependencies { keepers: KeeperRepository; audit?: AuditLog }

export interface JoinForm extends CommunityForm { person: string; email: string; nextEvent: string }

/** What someone who asks to join tells us, with every mistake reported together. */
export function joinDetails(form: JoinForm): JoinDetails {
  const { person, email, nextEvent, ...community } = checkAll({
    person: () => boundedText(form.person, "person", "Your name", LIMITS.personName, { required: true })!,
    email: () => emailAddress(form.email),
    ...communityChecks(form, { websiteRequired: true }),
    nextEvent: () => boundedText(form.nextEvent, "nextEvent", "Your next event", LIMITS.nextEvent),
  });
  return { name: person, email, community: community.name, city: community.city, website: community.website!, nextEvent };
}

export async function approveRequest(input: { requestId: string; keeperId: string }, { keepers, audit }: Dependencies): Promise<{ id: string }> {
  const request = await keepers.findRequest(input.requestId);
  if (!request || request.status !== "new") throw new Error("Someone on the team has decided on this already");
  const community = await keepers.createCommunity({
    name: request.community, city: request.city, website: request.website, ownerName: request.name, ownerEmail: request.email, slugs: slugs(request.community),
  }, input);
  if (!community) throw new Error("Someone on the team has decided on this already");
  await audit?.record({ actorId: input.keeperId, action: "keeper.approved", details: { communityId: community.id } });
  return community;
}

export async function declineRequest(input: { requestId: string; keeperId: string; reason: string }, { keepers, audit }: Dependencies): Promise<void> {
  const reason = boundedText(input.reason, "reason", "Your reason", LIMITS.reportMessage, { required: true })!;
  if (!(await keepers.declineRequest(input.requestId, input.keeperId, reason))) throw new Error("Someone on the team has decided on this already");
  await audit?.record({ actorId: input.keeperId, action: "keeper.declined" });
}

/** For a community the team already knows: no request, straight to its first event. */
export async function inviteCommunity(input: { keeperId: string; form: CommunityForm & { person: string; email: string } }, { keepers, audit }: Dependencies): Promise<{ id: string }> {
  const { form } = input;
  const checked = checkAll({
    ...communityChecks(form),
    person: () => boundedText(form.person, "person", "Their name", LIMITS.personName, { required: true })!,
    email: () => emailAddress(form.email),
  });
  const community = await keepers.createCommunity({
    name: checked.name, city: checked.city, website: null, ownerName: checked.person, ownerEmail: checked.email, slugs: slugs(checked.name),
  });
  await audit?.record({ actorId: input.keeperId, action: "keeper.invited", details: { communityId: community!.id } });
  return community!;
}

export async function pauseCommunity(input: { community: CommunityOverview; keeperId: string; typedName: string; reason: string }, { keepers, audit }: Dependencies): Promise<void> {
  const { community, keeperId } = input;
  const { reason } = checkAll({
    typedName: () => {
      if (input.typedName.trim().toLowerCase() !== community.name.trim().toLowerCase()) throw new ValidationError("typedName", `Type “${community.name}” to go on`);
    },
    reason: () => boundedText(input.reason, "reason", "Reason", LIMITS.reportMessage, { required: true })!,
  });
  if (await keepers.pause(community.id, reason)) await audit?.record({ actorId: keeperId, action: "keeper.paused", details: { communityId: community.id } });
}

export async function resumeCommunity(input: { communityId: string; keeperId: string }, { keepers, audit }: Dependencies): Promise<void> {
  if (await keepers.resume(input.communityId)) await audit?.record({ actorId: input.keeperId, action: "keeper.resumed", details: { communityId: input.communityId } });
}

/** The community's web address: its name, then its name with a few letters. */
function slugs(name: string): string[] {
  const base = slugify(name).slice(0, 60) || "community";
  return [base, ...Array.from({ length: 4 }, () => `${base}-${Math.random().toString(36).slice(2, 6)}`)];
}
