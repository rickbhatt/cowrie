import * as queries from "@/db/queries/ledgers.queries";
import type { Executor, Ledger } from "@/types";

import { getDatabase } from "./database";
import { useLiveQuery } from "./live-query";
import { getSession } from "./session";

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

/** The active ledger, live. */
export function useActiveLedger(): Ledger {
  return useLiveQuery(["ledgers", "settings"], readActiveLedger, []);
}
