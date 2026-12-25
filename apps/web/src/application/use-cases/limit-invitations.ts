import { createHash } from "node:crypto";
import { INVITES_A_DAY } from "../../domain/participant/invitation";
import type { RateLimiter } from "../ports/rate-limiter";

const DAY = 24 * 3600;

/** Counts one invitation from a community to one address, and refuses when there were too many today. */
export async function countInvitation(limiter: RateLimiter, communityId: string, email: string): Promise<void> {
  const address = createHash("sha256").update(email).digest("hex");
  if (!(await limiter.consume(`invite:${communityId}:${address}`, INVITES_A_DAY.toOneAddress, DAY))) {
    throw new Error("We have written to this address several times today. Try again tomorrow.");
  }
  if (!(await limiter.consume(`invite:${communityId}`, INVITES_A_DAY.together, DAY))) {
    throw new Error("Your community has sent many single invitations today. Add people as a list, or try again tomorrow.");
  }
}
