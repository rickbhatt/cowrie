import { SETTING_KEYS } from "@/db/models/settings.models";
import { deleteSetting, setSetting } from "@/db/mutations/settings.mutations";
import * as mutations from "@/db/mutations/sync.mutations";
import * as rows from "@/db/queries/backup.queries";
import { listPeriods } from "@/db/queries/cycles.queries";
import { getLedger } from "@/db/queries/ledgers.queries";
import { getSetting } from "@/db/queries/settings.queries";
import { listLedgerMembers, listSyncLedgers } from "@/db/queries/sync.queries";
import type { Executor, OutboxItem, SyncedTable } from "@/types";

import { readPersonalLedger } from "./ledgers";
import { getSession } from "./session";

/*
 * Which ledgers this phone syncs, and what happens to them when one leaves it. Everything here
 * runs inside the caller's transaction.
 */

/**
 * The account this phone syncs as; null while signed out, or before the local user has taken
 * the account's id.
 */
export function readSyncUser(db: Executor): string | null {
  const account = getSetting(db, SETTING_KEYS.accountUserId);
  return account && account === getSession(db).userId ? account : null;
}

/**
 * Starts syncing a ledger from scratch: everything is pulled again, and everything here that
 * may be news to the server is queued (it ignores what it already has). Sharing a ledger leaves
 * out rows deleted before: the other members never need to hear of them.
 */
export function followLedger(
  tx: Executor,
  ledgerId: string,
  { includeDeleted }: { includeDeleted: boolean },
): void {
  mutations.setSyncCursor(tx, ledgerId, null);
  const ledger = getLedger(tx, ledgerId);
  if (!ledger) return;
  const { userId } = getSession(tx);
  const items = (
    tableName: SyncedTable,
    found: { id: string; updatedAt: Date; deletedAt: Date | null }[],
  ): OutboxItem[] =>
    found
      .filter((row) => includeDeleted || row.deletedAt === null)
      .map((row) => ({
        tableName,
        ledgerId,
        rowId: row.id,
        changedAt: row.updatedAt,
      }));
  const mine = <T extends { createdBy: string }>(found: T[]) =>
    found.filter((row) => row.createdBy === userId);

  const isOwner = ledger.ownerId === userId;
  mutations.insertOutbox(tx, [
    ...(isOwner ? items("ledgers", [ledger]) : []),
    // Deleted ones too: an expense may still be in one.
    ...rows.listLedgerCategories(tx, ledgerId).map((row) => ({
      tableName: "categories" as const,
      ledgerId,
      rowId: row.id,
      changedAt: row.updatedAt,
    })),
    ...(isOwner
      ? items("cycles", listPeriods(tx, ledgerId, { includeDeleted: true }))
      : []),
    ...items("incomes", mine(rows.listLedgerIncomes(tx, ledgerId))),
    ...items("expenses", mine(rows.listLedgerExpenses(tx, ledgerId))),
  ]);
}

/** Switches to Personal if `ledgerId` is the active ledger, as it's going away. */
export function leaveActiveLedger(tx: Executor, ledgerId: string): void {
  if (getSession(tx).ledgerId !== ledgerId) return;
  setSetting(tx, SETTING_KEYS.activeLedgerId, readPersonalLedger(tx).id);
}

/**
 * The user was removed from a ledger, or left it: its contents go from this phone. The ledger's
 * own row and its members stay, to say what they were removed from.
 */
export function dropLedgerContents(tx: Executor, ledgerId: string): void {
  leaveActiveLedger(tx, ledgerId);
  mutations.purgeLedgerContents(tx, ledgerId);
  mutations.deleteSyncLedger(tx, ledgerId);
}

/** The ledgers the user was removed from and hasn't been told about yet. */
export function readRemovedIds(db: Executor): string[] {
  return JSON.parse(
    getSetting(db, SETTING_KEYS.removedFromLedgers) ?? "[]",
  ) as string[];
}

export function saveRemovedIds(tx: Executor, ids: string[]): void {
  const key = SETTING_KEYS.removedFromLedgers;
  if (ids.length === 0) deleteSetting(tx, key);
  else setSetting(tx, key, JSON.stringify(ids));
}

function removeLedger(tx: Executor, ledgerId: string): void {
  leaveActiveLedger(tx, ledgerId);
  mutations.purgeLedger(tx, ledgerId);
  mutations.deleteSyncLedger(tx, ledgerId);
}

/**
 * Takes every shared ledger off this phone, when another account takes over: they belong to
 * the old one, and stay on the server. Changes it never pushed are lost.
 */
export function removeSharedLedgers(tx: Executor): void {
  for (const { ledgerId } of listSyncLedgers(tx)) removeLedger(tx, ledgerId);
}

/**
 * After the account is deleted: the ledgers the user owned stay on this phone as ledgers of
 * their own, everyone's entries included; other people's are removed.
 */
export function keepOwnLedgersOnly(tx: Executor): void {
  const { userId } = getSession(tx);
  for (const { ledgerId } of listSyncLedgers(tx)) {
    if (getLedger(tx, ledgerId)?.ownerId !== userId) {
      removeLedger(tx, ledgerId);
      continue;
    }
    mutations.deleteSyncLedger(tx, ledgerId);
    for (const member of listLedgerMembers(tx, ledgerId)) {
      if (member.userId === userId || member.deletedAt) continue;
      mutations.putStoredRow(tx, "ledger_members", {
        ...member,
        deletedAt: new Date(),
      });
    }
  }
}
