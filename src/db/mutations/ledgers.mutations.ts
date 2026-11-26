import { eq } from "drizzle-orm";

import type { Executor, LedgerChanges } from "@/types";

import { ledgers } from "../models/ledgers.models";

/** Returns false if the ledger doesn't exist. */
export function updateLedger(
  db: Executor,
  id: string,
  changes: LedgerChanges,
): boolean {
  return (
    db.update(ledgers).set(changes).where(eq(ledgers.id, id)).run().changes > 0
  );
}
