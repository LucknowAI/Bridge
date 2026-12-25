/** After this long a Bridge Keeper types a new code from their authenticator app. */
export const KEEPER_HOURS = 12;
/** Wrong codes a Keeper may type in a quarter of an hour. */
export const KEEPER_CODE_LIMIT = { attempts: 5, windowSeconds: 15 * 60 };

/**
 * Whether the second sign-in step still counts. `confirmedAt` is when the
 * authenticator app was set up: a step passed before that belongs to an
 * earlier app and no longer counts.
 */
export function secondStepHolds(keeperAt: number | undefined, confirmedAt: Date | null, now = Date.now()): boolean {
  if (!keeperAt || !confirmedAt) return false;
  const passed = keeperAt * 1000;
  return passed <= now + 60_000 && now - passed < KEEPER_HOURS * 3600_000 && passed >= confirmedAt.getTime() - 5_000;
}
