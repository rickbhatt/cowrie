import type { Ledger } from "@/db/models/ledgers.models";
import * as queries from "@/db/queries/ledgers.queries";
import type { Executor } from "@/db/types";

import { getDatabase } from "./database";
import { useLiveQuery } from "./live-query";
import { getSession } from "./session";

export type { Ledger };

export function readActiveLedger(db: Executor): Ledger {
  const { ledgerId } = getSession(db);
  const ledger = queries.getLedger(db, ledgerId);
  if (!ledger) throw new Error(`The active ledger ${ledgerId} is missing`);
  return ledger;
}

/** The ledger entries are written to ("Personal" in Phase 1). */
export function getActiveLedger(): Ledger {
  return readActiveLedger(getDatabase());
}

/** The active ledger, live (its cycle start day changes in Settings). */
export function useActiveLedger(): Ledger {
  return useLiveQuery(["ledgers", "settings"], readActiveLedger, []);
}
