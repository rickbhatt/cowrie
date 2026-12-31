import { and, eq } from "drizzle-orm";

import type { Executor, NewExpense, OutboxItem, WireTable } from "@/types";

import { categories } from "../models/categories.models";
import { cycles } from "../models/cycles.models";
import { expenses } from "../models/expenses.models";
import { incomes } from "../models/incomes.models";
import { ledgerMembers, ledgers } from "../models/ledgers.models";
import { syncLedgers, syncOutbox } from "../models/sync.models";
import { WIRE_TABLES } from "../wire";

/** Starts syncing a ledger, or sets how far it has been pulled (null = pull everything). */
export function setSyncCursor(
  db: Executor,
  ledgerId: string,
  cursor: string | null,
): void {
  db.insert(syncLedgers)
    .values({ ledgerId, cursor })
    .onConflictDoUpdate({ target: syncLedgers.ledgerId, set: { cursor } })
    .run();
}

/** Stops syncing a ledger and forgets what it still had to push. Its rows stay. */
export function deleteSyncLedger(db: Executor, ledgerId: string): void {
  db.delete(syncLedgers).where(eq(syncLedgers.ledgerId, ledgerId)).run();
  db.delete(syncOutbox).where(eq(syncOutbox.ledgerId, ledgerId)).run();
}

/** SQLite allows a limited number of values per statement. */
const OUTBOX_CHUNK = 200;

/** Queues rows the triggers haven't: those from before their ledger was synced. */
export function insertOutbox(db: Executor, items: OutboxItem[]): void {
  for (let i = 0; i < items.length; i += OUTBOX_CHUNK) {
    db.insert(syncOutbox)
      .values(items.slice(i, i + OUTBOX_CHUNK))
      .onConflictDoNothing()
      .run();
  }
}

/**
 * Takes a row off the outbox: with `changedAt`, only if it hasn't changed again since.
 * Returns false if it wasn't there.
 */
export function deleteOutboxItem(
  db: Executor,
  item: Omit<OutboxItem, "changedAt"> & { changedAt?: Date },
): boolean {
  return (
    db
      .delete(syncOutbox)
      .where(
        and(
          eq(syncOutbox.tableName, item.tableName),
          eq(syncOutbox.ledgerId, item.ledgerId),
          eq(syncOutbox.rowId, item.rowId),
          item.changedAt ? eq(syncOutbox.changedAt, item.changedAt) : undefined,
        ),
      )
      .run().changes > 0
  );
}

/**
 * Writes a row whole, timestamps included, inserted or replacing the one with its key. The
 * tables differ only in columns, which `row` (from `fromWire`, or read from the same table)
 * already matches.
 */
export function putStoredRow(
  db: Executor,
  table: WireTable,
  row: Record<string, unknown>,
): void {
  if (table === "ledger_members") {
    const values = row as typeof ledgerMembers.$inferInsert;
    db.insert(ledgerMembers)
      .values(values)
      .onConflictDoUpdate({
        target: [ledgerMembers.ledgerId, ledgerMembers.userId],
        set: values,
      })
      .run();
    return;
  }
  const model = WIRE_TABLES[table] as typeof expenses;
  const values = row as NewExpense;
  db.insert(model)
    .values(values)
    .onConflictDoUpdate({ target: model.id, set: values })
    .run();
}

/** Deletes a ledger's entries, cycles and categories outright: it's no longer on this phone. */
export function purgeLedgerContents(db: Executor, ledgerId: string): void {
  // Expenses before the categories they point at.
  for (const table of [expenses, incomes, cycles, categories]) {
    db.delete(table).where(eq(table.ledgerId, ledgerId)).run();
  }
}

/** `purgeLedgerContents`, and the ledger itself with its members. */
export function purgeLedger(db: Executor, ledgerId: string): void {
  purgeLedgerContents(db, ledgerId);
  db.delete(ledgerMembers).where(eq(ledgerMembers.ledgerId, ledgerId)).run();
  db.delete(ledgers).where(eq(ledgers.id, ledgerId)).run();
}
