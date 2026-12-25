import { keepers } from "@match-maker/db";
import type { KeeperRepository } from "../../application/ports/keeper-repository";

/** The database functions already have the port's shape. */
export const postgresKeepers: KeeperRepository = keepers;
