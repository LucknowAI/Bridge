import { query } from "../client";
import { deleteExpired as deleteExpiredChallenges } from "./login-challenges";
import { AUDIT_RETENTION_DAYS } from "./audit";
import { USAGE_RETENTION_DAYS } from "./model-usage";
import { SENT_RETENTION_DAYS } from "./outbox";

/** How long a dead row is kept before the sweep removes it. */
export const RETENTION = {
  /** Expired login challenges stay a day, for investigating sign-in problems. */
  loginChallengeHours: 24,
  /** Rate-limit windows are at most 15 minutes; a day-old bucket is dead. */
  rateLimitBucketHours: 24,
} as const;

export interface SweepResult {
  loginChallenges: number;
  rateLimitBuckets: number;
  retrievalCache: number;
  pairExplanations: number;
  auditEvents: number;
}

/** Deletes rows that can no longer be used. Safe to run on any schedule. */
export async function sweepExpired(): Promise<SweepResult> {
  const loginChallenges = await deleteExpiredChallenges(RETENTION.loginChallengeHours);
  const buckets = await query(
    `delete from rate_limit_buckets where window_started_at < now() - make_interval(hours => $1)`,
    [RETENTION.rateLimitBucketHours]
  );
  const cache = await query(`delete from retrieval_cache where expires_at < now()`);
  const explanations = await query(`delete from pair_explanations where expires_at < now()`);
  await query(`delete from rerank_orders where expires_at < now()`);
  await query(`delete from cache_locks where expires_at < now()`);
  await query(`delete from model_usage where created_at < now() - make_interval(days => $1)`, [USAGE_RETENTION_DAYS]);
  await query(`delete from notification_outbox where status = 'sent' and sent_at < now() - make_interval(days => $1)`, [SENT_RETENTION_DAYS]);
  // A request to join nobody confirmed is dropped after a day, a declined one after a year.
  await query(`delete from join_requests where (status = 'unconfirmed' and created_at < now() - interval '1 day') or (status = 'declined' and decided_at < now() - interval '1 year')`);
  // Venue locations are only meaningful during the event day.
  await query(`delete from location_requests where created_at < now() - interval '1 day'`);
  const audits = await query(`delete from audit_events where created_at < now() - make_interval(days => $1)`, [AUDIT_RETENTION_DAYS]);
  return {
    loginChallenges, rateLimitBuckets: buckets.rowCount ?? 0, retrievalCache: cache.rowCount ?? 0,
    pairExplanations: explanations.rowCount ?? 0, auditEvents: audits.rowCount ?? 0,
  };
}
