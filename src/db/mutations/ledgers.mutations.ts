import { eq } from "drizzle-orm";

import type {
  Executor,
  LedgerChanges,
  NewLedger,
  NewLedgerMember,
} from "@/types";

import { ledgerMembers, ledgers } from "../models/ledgers.models";
import { softDelete } from "./soft-delete";

export function insertLedger(db: Executor, values: NewLedger): void {
  db.insert(ledgers).values(values).run();
}

export function insertLedgerMember(
  db: Executor,
  values: NewLedgerMember,
): void {
  db.insert(ledgerMembers).values(values).run();
}

/** Only the ledger's own row: its cycles and entries are reached through it. */
export const softDeleteLedger = (db: Executor, id: string, at?: Date) =>
  softDelete(db, ledgers, id, at);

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
