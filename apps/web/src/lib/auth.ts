import { notFound, redirect } from "next/navigation";
import { getSession } from "../../lib/session";
import { getContainer } from "../composition/container";
import { secondStepHolds } from "../domain/shared/keeper-session";
import { eventAllows, type EventAction } from "../domain/shared/event-lifecycle";
import { organizerCan, type OrganizerAction } from "../domain/shared/organizer-permissions";

/** With `action`, a page the event status does not allow sends the participant to the event landing page, which explains why. */
export async function requireParticipantEvent(eventSlug: string, returnPath?: string, action?: EventAction) {
  const target = returnPath || `/e/${eventSlug}`;
  const session = await getSession();
  if (!session) redirect(`/login?returnTo=${encodeURIComponent(target)}`);
  const container = getContainer();
  const event = await container.events.findByEventSlug(eventSlug);
  if (!event) notFound();
  const registered = await container.participants.hasEventAccess(event.id, session.attendeeId);
  // The landing page explains why: removed by the organizer, or a different account.
  if (!registered) redirect(`/e/${eventSlug}`);
  await container.events.markClaimed(event.id, session.attendeeId);
  if (action && !eventAllows(event.status, action)) redirect(`/e/${eventSlug}`);
  return { session, event, container };
}

export async function requireOrganizerEvent(orgSlug: string, eventSlug: string, returnPath?: string) {
  const target = returnPath || `/orgs/${orgSlug}/events/${eventSlug}`;
  const session = await getSession();
  if (!session) redirect(`/login?returnTo=${encodeURIComponent(target)}`);
  const container = getContainer();
  const event = await container.events.findBySlug(orgSlug, eventSlug);
  if (!event) notFound();
  const roles = await container.events.organizerRoles(event.id, session.attendeeId);
  if (!organizerCan(roles, "view")) notFound();
  const can = (action: OrganizerAction) => organizerCan(roles, action);
  return { session, event, container, can };
}

/**
 * Organization pages. Members always get in; with `allowEventOrganizers`, so do
 * people who organize one of its events without being members (they see only
 * their events). `isMember` says whether they may create events.
 */
export async function requireOrganizationMember(orgSlug: string, returnPath?: string, options: { allowEventOrganizers?: boolean } = {}) {
  const target = returnPath || `/orgs/${orgSlug}/events/new`;
  const session = await getSession();
  if (!session) redirect(`/login?returnTo=${encodeURIComponent(target)}`);
  const container = getContainer();
  const organization = await container.communities.findBySlug(orgSlug);
  if (!organization) notFound();
  const member = await container.communities.member(organization.id, session.attendeeId);
  const isMember = member !== null;
  if (!isMember && !(options.allowEventOrganizers && (await container.events.listForOrganization(orgSlug, session.attendeeId)).length)) notFound();
  if (member && !member.joined) await container.communities.markJoined(organization.id, session.attendeeId);
  return { session, organization, container, isMember, role: member?.role ?? null };
}

/**
 * Pages of the Bridge team. For everyone else they do not exist; a Keeper who
 * has not passed the second step in the last hours is asked for it first.
 */
export async function requireKeeper() {
  const session = await getSession();
  if (!session) redirect("/login?returnTo=%2Fkeepers");
  const container = getContainer();
  const keeper = await container.keepers.find(session.attendeeId);
  if (!keeper) notFound();
  if (!secondStepHolds(session.keeperAt, keeper.confirmed_at)) redirect("/keepers/code");
  return { session, container, keeperId: session.attendeeId };
}
