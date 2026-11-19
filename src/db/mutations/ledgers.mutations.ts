import { eq } from "drizzle-orm";

import { ledgers, type NewLedger } from "../models/ledgers.models";
import type { Executor } from "../types";

export type LedgerChanges = Partial<Pick<NewLedger, "name" | "cycleStartDay">>;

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
