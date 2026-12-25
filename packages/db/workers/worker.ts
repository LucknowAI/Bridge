import "dotenv/config";
import { assertEnv } from "../../../apps/web/src/lib/env";
import { closePool } from "../src/client";
import { processEmbedJob } from "./embed.worker";
import { processMatchJob } from "./match.worker";
import { sweepIfDue } from "./housekeeping.worker";
import { processNotification } from "./notification.worker";
import { reportHealthIfDue } from "./metrics.worker";
import { getContainer } from "../../../apps/web/src/composition/container";

/**
 * How many of each kind of work run side by side. Most of the time goes into
 * waiting for the model service, so when a whole room saves its profiles
 * together, lists come out several at a time. Every lane claims its own jobs,
 * as a second worker would. Each lane holds a database connection only while
 * it talks to the database.
 */
const LANES = { embed: 4, match: 4, notify: 2 } as const;
const IDLE_MS = 1200;

let stopping = false;
process.on("SIGINT", () => { stopping = true; });
process.on("SIGTERM", () => { stopping = true; });

const pause = () => new Promise((resolve) => setTimeout(resolve, IDLE_MS));

/** Does one kind of work until told to stop, resting only when there is none. */
async function lane(work: () => Promise<boolean>) {
  while (!stopping) {
    if (!(await work())) await pause();
  }
}

async function chores() {
  while (!stopping) {
    await sweepIfDue();
    await reportHealthIfDue(getContainer().metrics);
    await pause();
  }
}

async function main() {
  assertEnv("worker");
  console.info(`[worker] started (version ${process.env.APP_VERSION || "dev"}), lanes:`, LANES);
  const lanes = (count: number, work: () => Promise<boolean>) => Array.from({ length: count }, () => lane(work));
  await Promise.all([
    chores(),
    ...lanes(LANES.embed, () => processEmbedJob()),
    ...lanes(LANES.match, () => processMatchJob()),
    ...lanes(LANES.notify, () => processNotification()),
  ]);
  await closePool();
  console.info("[worker] stopped");
}

main().catch(async (error) => {
  console.error("[worker] fatal error", error);
  await closePool().catch(() => {});
  process.exit(1);
});
