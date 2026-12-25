import { isInProgress, type QueueState } from "@/src/domain/matching/match-status";
import { ActionForm, type FormAction } from "../ui/form";
import AutoRefresh from "./AutoRefresh";

const EMPTY: Record<QueueState, { title: string; body: string; button?: string }> = {
  none: { title: "Your list is not ready yet", body: "Start matching to see who fits your profile.", button: "Find people" },
  queued: { title: "Finding your people", body: "This page updates by itself." },
  running: { title: "Finding your people", body: "This usually takes under a minute. The page updates by itself." },
  stuck: { title: "This is taking longer than usual", body: "Something may have interrupted it.", button: "Try again" },
  failed: { title: "We could not build your list", body: "Try again, or tell the organiser if it keeps happening.", button: "Try again" },
  done: { title: "You are early", body: "Nobody who fits has saved a profile yet. New people show up here as they join.", button: "Check again" },
};

/**
 * What the matches page says about background matching. With no matches it
 * explains the state; with matches it only flags an update in progress or a
 * failed one. `refresh` is omitted when the event no longer allows refreshing.
 */
export default function MatchStatus({ state, hasMatches, refresh }: { state: QueueState; hasMatches: boolean; refresh?: FormAction }) {
  const working = isInProgress(state) && <AutoRefresh />;
  const retry = (label: string) => refresh && <ActionForm action={refresh} label={label} pendingLabel="Queuing…" />;

  if (hasMatches) {
    if (isInProgress(state)) return <p role="status" className="notice">Updating your list…{working}</p>;
    if (state === "stuck" || state === "failed") {
      return <div role="status" className="form-alert">
        <p style={{ marginTop: 0 }}>The last update did not finish. This is your previous list.</p>
        {retry("Try again")}
      </div>;
    }
    return null;
  }

  if (!refresh && !isInProgress(state)) {
    return <section className="empty-state"><h2>No list was saved for you</h2><p>This event has closed.</p></section>;
  }
  const copy = EMPTY[state];
  return <section className="empty-state" role="status">
    <h2>{copy.title}</h2>
    <p>{copy.body}</p>
    {working}
    {copy.button && retry(copy.button)}
  </section>;
}
