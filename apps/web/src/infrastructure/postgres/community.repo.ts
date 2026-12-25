import { communities } from "@match-maker/db";
import type { CommunityRepository } from "../../application/ports/community-repository";

/** The database functions already have the port's shape. */
export const postgresCommunities: CommunityRepository = communities;
