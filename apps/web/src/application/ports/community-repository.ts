import type { OrganizerRole } from "../../domain/shared/organizer-permissions";

export interface Community {
  id: string;
  name: string;
  slug: string;
  city: string | null;
  website: string | null;
  created_at: Date;
}

export interface TeamMember {
  id: string;
  name: string | null;
  email: string;
  role: OrganizerRole;
  invited_at: Date | null;
  /** False until they have signed in to Bridge for the first time. */
  signed_in: boolean;
}

export interface CommunityRepository {
  /** Null for an unknown community, and for one that is paused. */
  findBySlug(slug: string): Promise<Community | null>;
  update(id: string, details: { name: string; city: string; website: string | null }): Promise<void>;
  /** Owners first. */
  team(communityId: string): Promise<TeamMember[]>;
  member(communityId: string, attendeeId: string): Promise<TeamMember | null>;
  /** Also queues their e-mail. False when they are on the team already. */
  addMember(input: { communityId: string; email: string; role: OrganizerRole; invitedBy: string }): Promise<boolean>;
  /** False when they were asked less than `afterMinutes` ago. */
  inviteAgain(communityId: string, attendeeId: string, afterMinutes: number): Promise<boolean>;
  setRole(communityId: string, attendeeId: string, role: OrganizerRole): Promise<boolean>;
  /** Also takes them off every event of the community they helped run. */
  removeMember(communityId: string, attendeeId: string): Promise<boolean>;
}
