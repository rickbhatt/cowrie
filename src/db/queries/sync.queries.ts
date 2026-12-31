import { and, eq } from "drizzle-orm";

import type { Executor, OutboxItem, StoredRow, WireTable } from "@/types";

import { ledgerMembers } from "../models/ledgers.models";
import { syncLedgers, syncOutbox } from "../models/sync.models";
import { WIRE_TABLES } from "../wire";

/** The shared ledgers this phone syncs, and how far each has been pulled. */
export function listSyncLedgers(db: Executor) {
  return db.select().from(syncLedgers).all();
}

export function getSyncLedger(db: Executor, ledgerId: string) {
  return db
    .select()
    .from(syncLedgers)
    .where(eq(syncLedgers.ledgerId, ledgerId))
    .get();
}

export function listOutbox(db: Executor): OutboxItem[] {
  return db.select().from(syncOutbox).all();
}

export function hasOutbox(db: Executor): boolean {
  return (
    db.select({ id: syncOutbox.rowId }).from(syncOutbox).limit(1).get() !==
    undefined
  );
}

/** One synced row, soft-deleted or not. `rowId` is a member's user id, else the row's id. */
export function getStoredRow(
  db: Executor,
  table: WireTable,
  ledgerId: string,
  rowId: string,
): StoredRow | undefined {
  if (table === "ledger_members") {
    return db
      .select()
      .from(ledgerMembers)
      .where(
        and(
          eq(ledgerMembers.ledgerId, ledgerId),
          eq(ledgerMembers.userId, rowId),
        ),
      )
      .get();
  }
  const model = WIRE_TABLES[table];
  return db.select().from(model).where(eq(model.id, rowId)).get() as
    StoredRow | undefined;
}

export function listLedgerMembers(db: Executor, ledgerId: string) {
  return db
    .select()
    .from(ledgerMembers)
    .where(eq(ledgerMembers.ledgerId, ledgerId))
    .all();
}
