import { query } from "@match-maker/db";
import type { RateLimiter } from "../../application/ports/rate-limiter";

/** Shared rate limiting for every web replica, backed by the existing database. */
export class PostgresRateLimiter implements RateLimiter {
  async consume(key: string, limit: number, windowSeconds: number): Promise<boolean> {
    const { rows } = await query<{ count: number }>(
      `insert into rate_limit_buckets (bucket_key, window_started_at, count)
       values ($1, now(), 1)
       on conflict (bucket_key) do update set
         window_started_at = case
           when rate_limit_buckets.window_started_at <= now() - make_interval(secs => $2) then now()
           else rate_limit_buckets.window_started_at end,
         count = case
           when rate_limit_buckets.window_started_at <= now() - make_interval(secs => $2) then 1
           else rate_limit_buckets.count + 1 end
       returning count`,
      [key, windowSeconds]
    );
    return Number(rows[0]?.count ?? limit + 1) <= limit;
  }

  /** Whether the key has used up its limit in the current window, without counting this look. */
  async isSpent(key: string, limit: number, windowSeconds: number): Promise<boolean> {
    const { rows } = await query(
      `select 1 from rate_limit_buckets
        where bucket_key = $1 and count >= $2 and window_started_at > now() - make_interval(secs => $3)`,
      [key, limit, windowSeconds]
    );
    return rows.length > 0;
  }
}
