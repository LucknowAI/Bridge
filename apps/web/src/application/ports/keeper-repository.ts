import type { EventSummary } from "./event-repository";

export interface Keeper {
  attendee_id: string;
  /** Encrypted; null until they set up their authenticator app. */
  secret: string | null;
  confirmed_at: Date | null;
}

export interface JoinDetails {
  name: string;
  email: string;
  community: string;
  city: string;
  website: string;
  nextEvent: string | null;
}

export interface JoinRequest {
  id: string;
  name: string;
  email: string;
  community: string;
  city: string;
  website: string;
  next_event: string | null;
  status: "unconfirmed" | "new" | "approved" | "declined";
  confirmed_at: Date | null;
  decided_at: Date | null;
  reason: string | null;
}

export interface NewCommunity {
  name: string;
  city: string;
  website: string | null;
  ownerName: string;
  ownerEmail: string;
  /** Tried in order until one is free. */
  slugs: string[];
}

export interface CommunitySummary {
  id: string;
  name: string;
  slug: string;
  city: string | null;
  created_at: Date;
  paused_at: Date | null;
  paused_reason: string | null;
  events: number;
  /** Nobody on the team has signed in yet. */
  waiting: boolean;
}

export interface CommunityOverview extends CommunitySummary {
  attendees: number;
  signed_in: number;
  agreed: number;
}

/** What the Bridge team works with: requests to join, and every community in totals. */
export interface KeeperRepository {
  find(attendeeId: string): Promise<Keeper | null>;
  /** Keeps a new secret until it is confirmed; never replaces a confirmed one. */
  offerSecret(attendeeId: string, secret: string): Promise<void>;
  /** Spends one authenticator time step; false when it was used before. */
  useStep(attendeeId: string, step: number): Promise<boolean>;

  createRequest(input: JoinDetails): Promise<string>;
  /** Makes a request count once its address is confirmed, and tells the team. */
  confirmRequest(id: string): Promise<boolean>;
  listRequests(): Promise<JoinRequest[]>;
  findRequest(id: string): Promise<JoinRequest | null>;
  countNewRequests(): Promise<number>;
  /** With a request, null when someone decided on it already. */
  createCommunity(input: NewCommunity, decision?: { requestId: string; keeperId: string }): Promise<{ id: string; slug: string } | null>;
  declineRequest(id: string, keeperId: string, reason: string): Promise<boolean>;

  totals(): Promise<{ communities: number; events: number; attendees: number }>;
  eventsComingUp(limit?: number): Promise<EventSummary[]>;
  listCommunities(search?: string): Promise<CommunitySummary[]>;
  findCommunity(id: string): Promise<CommunityOverview | null>;
  eventsOf(communityId: string): Promise<EventSummary[]>;
  pause(communityId: string, reason: string): Promise<boolean>;
  resume(communityId: string): Promise<boolean>;
}
