import type { CommunitySummary } from "@/src/application/ports/keeper-repository";

/** Where a community stands: paused by us, invited but nobody came yet, or running. */
export function stateOf(community: CommunitySummary): { key: "paused" | "invited" | "active"; label: string; tone?: "good" | "bad" } {
  if (community.paused_at) return { key: "paused", label: "Paused", tone: "bad" };
  return community.waiting ? { key: "invited", label: "Invited" } : { key: "active", label: "Active", tone: "good" };
}
