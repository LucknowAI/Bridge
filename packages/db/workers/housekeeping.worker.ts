import { audit, events, housekeeping } from "../src/index";
import { FINISH_AFTER_DAYS } from "../../../apps/web/src/domain/shared/event-lifecycle";

export const SWEEP_EVERY_MS = 60 * 60 * 1000;

let lastSweep = 0;

/** Runs the hourly chores at most once per SWEEP_EVERY_MS; the first call runs them immediately. */
export async function sweepIfDue(now = Date.now()): Promise<boolean> {
  if (now - lastSweep < SWEEP_EVERY_MS) return false;
  lastSweep = now;
  // Housekeeping must never stop matching; the next hour tries again.
  await chore("removed expired rows", () => housekeeping.sweepExpired());
  await chore("finished events that are over", async () => {
    const finished = await events.finishPast(FINISH_AFTER_DAYS);
    for (const eventId of finished) await audit.record({ eventId, action: "event.finished", details: { by: "schedule" } });
    return finished.length;
  });
  return true;
}

async function chore(name: string, work: () => Promise<unknown>) {
  try {
    console.info(`[worker:housekeeping] ${name}`, await work());
  } catch (error) {
    console.error(`[worker:housekeeping] failed: ${name}`, error);
  }
}
