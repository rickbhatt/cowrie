import { newId } from "@/db/id";
import {
  cycleCloseToldKey,
  DRIVE_SETTING_KEYS,
  SETTING_KEYS,
} from "@/db/models/settings.models";
import * as mutations from "@/db/mutations/backup.mutations";
import * as cycleMutations from "@/db/mutations/cycles.mutations";
import * as settingMutations from "@/db/mutations/settings.mutations";
import * as queries from "@/db/queries/backup.queries";
import { nextCategorySortOrder } from "@/db/queries/categories.queries";
import * as cycleQueries from "@/db/queries/cycles.queries";
import { nextGoalSortOrder } from "@/db/queries/goals.queries";
import { getLedger } from "@/db/queries/ledgers.queries";
import { previousCycleBefore } from "@/domain/cycles";
import type { CycleRange, Db, Executor, SettingKey } from "@/types";

import { getSession } from "./session";

/*
 * Restore merges, so nothing entered on this phone is lost: the backup is the base and
 * this phone's data is added to it.
 * - A row on both sides (same id, e.g. this phone's own older backup): the one updated last
 *   wins, deletions included.
 * - Expenses and incomes only on this phone: added, moved onto the backup's ledger and user.
 * - Categories only on this phone: matched to the backup's by name, else added at the end.
 * - Goals only on this phone: added at the end of the backup user's goals (never matched by
 *   name: two goals can share one). Their entries come along. Goals have no ledger, so only
 *   their user moves.
 * - Cycles: the backup's (they must run back to back). This phone's entries fall into them
 *   by date; earlier cycles are added for any entry older than them all. A backup without
 *   cycles takes this phone's.
 * - Settings: the backup's; keys only this phone has are added. The Drive backup state is
 *   always this phone's (which account it backs up to, and when it last did). This phone's
 *   pinned goal is kept if the backup has none pinned.
 * - This phone's seeded user and ledger are left out: their entries have moved.
 */

/** Settings that belong to the database they're in, never carried over. */
const OWN_SETTINGS: readonly SettingKey[] = [
  SETTING_KEYS.localUserId,
  SETTING_KEYS.activeLedgerId,
  SETTING_KEYS.backupExportedAt,
  SETTING_KEYS.backupRestored,
  SETTING_KEYS.darkMode,
  // The merged data isn't what was last backed up, so the next auto backup must run.
  SETTING_KEYS.driveBackupUnchanged,
];

const isNewer = (mine: { updatedAt: Date }, theirs: { updatedAt: Date }) =>
  mine.updatedAt.getTime() > theirs.updatedAt.getTime();

/** Merges `live`'s categories in; returns where each of its category ids now points. */
function mergeCategories(
  tx: Executor,
  live: Executor,
  from: string,
  to: string,
): Map<string, string> {
  const ids = new Map<string, string>();
  const byName = new Map(
    queries
      .listLedgerCategories(tx, to)
      .filter((c) => c.deletedAt === null)
      .map((c) => [c.name.trim().toLowerCase(), c.id]),
  );
  for (const category of queries.listLedgerCategories(live, from)) {
    const existing = queries.getCategoryById(tx, category.id);
    if (existing) {
      if (isNewer(category, existing)) {
        mutations.putCategory(tx, { ...category, ledgerId: existing.ledgerId });
      }
      ids.set(category.id, category.id);
      continue;
    }
    const match = byName.get(category.name.trim().toLowerCase());
    if (match && category.deletedAt === null) {
      ids.set(category.id, match);
      continue;
    }
    mutations.putCategory(tx, {
      ...category,
      ledgerId: to,
      sortOrder: nextCategorySortOrder(tx, to),
    });
    ids.set(category.id, category.id);
  }
  return ids;
}

/**
 * Gives the merged entries cycles: this phone's when the backup has none, else earlier
 * cycles before the backup's first until the oldest entry is covered.
 */
function coverEntries(
  tx: Executor,
  live: Executor,
  from: string,
  to: string,
): void {
  const cycles = cycleQueries.listCycles(tx, to);
  if (cycles.length === 0) {
    cycleMutations.insertCycles(
      tx,
      cycleQueries
        .listCycles(live, from)
        .map((cycle) => ({ ...cycle, ledgerId: to })),
    );
    return;
  }
  const earliest = queries.earliestEntryDate(tx, to);
  const ledger = getLedger(tx, to);
  if (!earliest || !ledger) return;
  let first: CycleRange = cycles[cycles.length - 1];
  while (earliest < first.startDate) {
    const range = previousCycleBefore(first, ledger.cycleStartDay);
    cycleMutations.insertCycles(tx, [
      { id: newId(), ledgerId: to, budgetPaise: null, ...range },
    ]);
    first = range;
  }
}

/** Adds the live database's data to `restored` (a checked, migrated backup), in place. */
export function mergeLiveData(restored: Db, live: Db): void {
  const mine = getSession(live);
  const theirs = getSession(restored);
  const to = theirs.ledgerId;

  restored.transaction((tx) => {
    const categoryIds = mergeCategories(tx, live, mine.ledgerId, to);
    const carried = <T extends { ledgerId: string; createdBy: string }>(
      row: T,
      existing: T | undefined,
    ): T => ({
      ...row,
      ledgerId: existing?.ledgerId ?? to,
      createdBy: existing?.createdBy ?? theirs.userId,
    });

    for (const expense of queries.listLedgerExpenses(live, mine.ledgerId)) {
      const existing = queries.getExpenseById(tx, expense.id);
      if (existing && !isNewer(expense, existing)) continue;
      mutations.putExpense(tx, {
        ...carried(expense, existing),
        categoryId: categoryIds.get(expense.categoryId) ?? expense.categoryId,
      });
    }
    for (const income of queries.listLedgerIncomes(live, mine.ledgerId)) {
      const existing = queries.getIncomeById(tx, income.id);
      if (existing && !isNewer(income, existing)) continue;
      mutations.putIncome(tx, carried(income, existing));
    }

    const owned = <T extends { createdBy: string }>(
      row: T,
      existing: T | undefined,
    ): T => ({ ...row, createdBy: existing?.createdBy ?? theirs.userId });
    for (const goal of queries.listUserGoals(live, mine.userId)) {
      const existing = queries.getGoalById(tx, goal.id);
      if (existing && !isNewer(goal, existing)) continue;
      mutations.putGoal(tx, {
        ...owned(goal, existing),
        sortOrder: existing
          ? goal.sortOrder
          : nextGoalSortOrder(tx, theirs.userId),
      });
    }
    for (const entry of queries.listUserGoalEntries(live, mine.userId)) {
      const existing = queries.getGoalEntryById(tx, entry.id);
      if (existing && !isNewer(entry, existing)) continue;
      mutations.putGoalEntry(tx, owned(entry, existing));
    }

    coverEntries(tx, live, mine.ledgerId, to);

    for (const key of DRIVE_SETTING_KEYS)
      settingMutations.deleteSetting(tx, key);
    const theirKeys = new Set(queries.listSettings(tx).map((s) => s.key));
    for (const setting of queries.listSettings(live)) {
      const own = setting.key as SettingKey;
      const key =
        own === cycleCloseToldKey(mine.ledgerId) ? cycleCloseToldKey(to) : own;
      if (OWN_SETTINGS.includes(key) || theirKeys.has(key)) continue;
      settingMutations.setSetting(tx, key, setting.value);
    }
  });
}
