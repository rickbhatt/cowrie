import { newId } from "@/db/id";
import {
  cycleCloseToldKey,
  DRIVE_SETTING_KEYS,
  SETTING_KEYS,
} from "@/db/models/settings.models";
import * as mutations from "@/db/mutations/backup.mutations";
import * as cycleMutations from "@/db/mutations/cycles.mutations";
import { insertLedgerMember } from "@/db/mutations/ledgers.mutations";
import * as settingMutations from "@/db/mutations/settings.mutations";
import { deleteSyncLedger, putStoredRow } from "@/db/mutations/sync.mutations";
import * as queries from "@/db/queries/backup.queries";
import { nextCategorySortOrder } from "@/db/queries/categories.queries";
import * as cycleQueries from "@/db/queries/cycles.queries";
import { nextGoalSortOrder } from "@/db/queries/goals.queries";
import { getLedger, listOwnedLedgers } from "@/db/queries/ledgers.queries";
import { getSetting } from "@/db/queries/settings.queries";
import { listLedgerMembers, listSyncLedgers } from "@/db/queries/sync.queries";
import { getUser } from "@/db/queries/users.queries";
import { previousCycleBefore } from "@/domain/cycles";
import type { Db, Executor, Ledger, Period, SettingKey } from "@/types";

import { adoptRestoredUser } from "./account";
import { readPersonalLedger } from "./ledgers";
import { getSession } from "./session";
import { followLedger, removeSharedLedgers } from "./synced-ledgers";

/*
 * Restore merges, so nothing entered on this phone is lost: the backup is the base and
 * this phone's data is added to it.
 * - A row on both sides (same id, e.g. this phone's own older backup): the one updated last
 *   wins, deletions included.
 * - Ledgers: this phone's Personal merges into the backup's Personal, whichever ledger is
 *   active on either side. Any other ledger keeps its id: one only on this phone is added
 *   whole; for one on both sides, its row and cycles come together from the side that
 *   changed last (its switches and its dates depend on each other).
 * - Shared ledgers this phone syncs: brought over as they are, everyone's rows under their own
 *   names, as this phone's copy follows the server and the backup's is from some time ago.
 *   Then every shared ledger, the backup's too, syncs from scratch.
 * - Expenses and incomes only on this phone: added to their ledger, under the backup's user.
 * - Categories only on this phone: matched to the backup's by name, else added at the end.
 * - Goals only on this phone: added at the end of the backup user's goals (never matched by
 *   name: two goals can share one). Their entries come along. Goals have no ledger, so only
 *   their user moves.
 * - Personal's cycles: the backup's (they must run back to back). This phone's entries fall
 *   into them by date; earlier cycles are added for any entry older than them all. A backup
 *   without cycles takes this phone's.
 * - Settings: the backup's; keys only this phone has are added. The Drive backup state is
 *   always this phone's (which account it backs up to, and when it last did). This phone's
 *   pinned goal is kept if the backup has none pinned.
 * - This phone's user and Personal ledger are left out: their entries have moved.
 * - While this phone is signed in, the backup's user then becomes the account's user.
 * - The backup's active ledger stays active, or Personal if that one ends up deleted.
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

/** When a ledger last changed: its own row or any of its cycles. */
const ledgerChangedAt = (db: Executor, ledger: Ledger): number =>
  Math.max(
    ledger.updatedAt.getTime(),
    ...cycleQueries
      .listPeriods(db, ledger.id, { includeDeleted: true })
      .map((cycle) => cycle.updatedAt.getTime()),
  );

/**
 * Brings one of this phone's other ledgers (not Personal) into the backup under the same id,
 * with its cycles, unless the backup's copy changed last. Returns true if it's new there.
 */
function mergeLedger(
  tx: Executor,
  live: Executor,
  ledger: Ledger,
  userId: string,
): boolean {
  const existing = getLedger(tx, ledger.id);
  if (
    existing &&
    ledgerChangedAt(live, ledger) <= ledgerChangedAt(tx, existing)
  ) {
    return false;
  }
  mutations.putLedger(tx, {
    ...ledger,
    ownerId: existing?.ownerId ?? userId,
  });
  const all = { includeDeleted: true };
  cycleMutations.purgeCycles(
    tx,
    cycleQueries.listPeriods(tx, ledger.id, all).map((cycle) => cycle.id),
  );
  cycleMutations.insertCycles(
    tx,
    cycleQueries.listPeriods(live, ledger.id, all),
  );
  if (existing) return false;
  insertLedgerMember(tx, {
    ledgerId: ledger.id,
    userId,
    role: "owner",
    joinedAt: ledger.createdAt,
  });
  return true;
}

/**
 * Merges the categories of `live`'s ledger `from` into `to`; returns where each of their ids
 * now points. A ledger new to the backup keeps their order.
 */
function mergeCategories(
  tx: Executor,
  live: Executor,
  from: string,
  to: string,
  isNewLedger: boolean,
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
      sortOrder: isNewLedger
        ? category.sortOrder
        : nextCategorySortOrder(tx, to),
    });
    ids.set(category.id, category.id);
  }
  return ids;
}

/**
 * Gives Personal's merged entries cycles: this phone's when the backup has none, else earlier
 * cycles before the backup's first until the oldest entry is covered.
 */
function coverEntries(
  tx: Executor,
  live: Executor,
  from: string,
  to: string,
): void {
  const cycles = cycleQueries.listPeriods(tx, to);
  if (cycles.length === 0) {
    cycleMutations.insertCycles(
      tx,
      cycleQueries
        .listPeriods(live, from)
        .map((cycle) => ({ ...cycle, ledgerId: to })),
    );
    return;
  }
  const earliest = queries.earliestEntryDate(tx, to);
  const ledger = getLedger(tx, to);
  if (!earliest || !ledger) return;
  let first: Period = cycles[cycles.length - 1];
  while (earliest < first.startDate) {
    const range = previousCycleBefore(first, ledger.cycleStartDay);
    cycleMutations.insertCycles(tx, [
      { id: newId(), ledgerId: to, budgetPaise: null, ...range },
    ]);
    first = range;
  }
}

/** Merges the expenses and incomes of `live`'s ledger `from` into `to`. */
function mergeEntries(
  tx: Executor,
  live: Executor,
  from: string,
  to: string,
  userId: string,
  categoryIds: Map<string, string>,
): void {
  const carried = <T extends { ledgerId: string; createdBy: string }>(
    row: T,
    existing: T | undefined,
  ): T => ({
    ...row,
    ledgerId: to,
    createdBy: existing?.createdBy ?? userId,
  });

  for (const expense of queries.listLedgerExpenses(live, from)) {
    const existing = queries.getExpenseById(tx, expense.id);
    if (existing && !isNewer(expense, existing)) continue;
    mutations.putExpense(tx, {
      ...carried(expense, existing),
      categoryId: categoryIds.get(expense.categoryId) ?? expense.categoryId,
    });
  }
  for (const income of queries.listLedgerIncomes(live, from)) {
    const existing = queries.getIncomeById(tx, income.id);
    if (existing && !isNewer(income, existing)) continue;
    mutations.putIncome(tx, carried(income, existing));
  }
}

/**
 * Brings one of this phone's shared ledgers into the backup as it is. An entry only the backup
 * has stays (a sync settles it), and one on both sides is the newer one.
 */
function mergeSharedLedger(
  tx: Executor,
  live: Executor,
  ledgerId: string,
  mine: string,
  theirs: string,
): void {
  const ledger = getLedger(live, ledgerId);
  // Joined, but nothing has been pulled yet: the next sync finds it again.
  if (!ledger) return;
  /** This phone's user is the backup's here, until both become the account's. */
  const personId = (id: string) => (id === mine ? theirs : id);
  const members = listLedgerMembers(live, ledgerId);
  const entries = {
    incomes: queries.listLedgerIncomes(live, ledgerId),
    expenses: queries.listLedgerExpenses(live, ledgerId),
  };
  const people = new Set([
    ledger.ownerId,
    ...members.map((member) => member.userId),
    ...[...entries.incomes, ...entries.expenses].map((row) => row.createdBy),
  ]);
  people.delete(mine);
  for (const id of people) {
    const user = getUser(live, id);
    if (user) putStoredRow(tx, "users", user);
  }
  mutations.putLedger(tx, { ...ledger, ownerId: personId(ledger.ownerId) });
  for (const member of members) {
    putStoredRow(tx, "ledger_members", {
      ...member,
      userId: personId(member.userId),
    });
  }
  for (const category of queries.listLedgerCategories(live, ledgerId)) {
    mutations.putCategory(tx, category);
  }
  const all = { includeDeleted: true };
  cycleMutations.purgeCycles(
    tx,
    cycleQueries.listPeriods(tx, ledgerId, all).map((cycle) => cycle.id),
  );
  cycleMutations.insertCycles(
    tx,
    cycleQueries.listPeriods(live, ledgerId, all),
  );
  for (const income of entries.incomes) {
    const existing = queries.getIncomeById(tx, income.id);
    if (existing && !isNewer(income, existing)) continue;
    mutations.putIncome(tx, {
      ...income,
      createdBy: personId(income.createdBy),
    });
  }
  for (const expense of entries.expenses) {
    const existing = queries.getExpenseById(tx, expense.id);
    if (existing && !isNewer(expense, existing)) continue;
    mutations.putExpense(tx, {
      ...expense,
      createdBy: personId(expense.createdBy),
    });
  }
}

/** Adds the live database's data to `restored` (a checked, migrated backup), in place. */
export function mergeLiveData(restored: Db, live: Db): void {
  const mine = getSession(live);
  const theirs = getSession(restored);
  const from = readPersonalLedger(live).id;
  const to = readPersonalLedger(restored).id;

  const shared = listSyncLedgers(live).map((ledger) => ledger.ledgerId);

  restored.transaction((tx) => {
    // The backup is of another account than the one signed in here: its shared ledgers are
    // that account's.
    const isSignedIn =
      getSetting(live, SETTING_KEYS.accountUserId) !== undefined;
    if (isSignedIn && theirs.userId !== mine.userId) removeSharedLedgers(tx);

    for (const ledgerId of shared) {
      mergeSharedLedger(tx, live, ledgerId, mine.userId, theirs.userId);
    }
    // Deleted ledgers too: a deletion made after the backup counts, like any other row's.
    const ledgers = listOwnedLedgers(live, mine.userId, {
      includeDeleted: true,
    });
    for (const ledger of ledgers) {
      if (shared.includes(ledger.id)) continue;
      const target = ledger.isPersonal ? to : ledger.id;
      const isNew =
        !ledger.isPersonal && mergeLedger(tx, live, ledger, theirs.userId);
      const categoryIds = mergeCategories(tx, live, ledger.id, target, isNew);
      mergeEntries(tx, live, ledger.id, target, theirs.userId, categoryIds);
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

    coverEntries(tx, live, from, to);

    if (getLedger(tx, theirs.ledgerId)?.deletedAt) {
      settingMutations.setSetting(tx, SETTING_KEYS.activeLedgerId, to);
    }

    for (const key of DRIVE_SETTING_KEYS)
      settingMutations.deleteSetting(tx, key);
    const theirKeys = new Set(queries.listSettings(tx).map((s) => s.key));
    for (const setting of queries.listSettings(live)) {
      const own = setting.key as SettingKey;
      const key = own === cycleCloseToldKey(from) ? cycleCloseToldKey(to) : own;
      if (OWN_SETTINGS.includes(key) || theirKeys.has(key)) continue;
      settingMutations.setSetting(tx, key, setting.value);
    }
    adoptRestoredUser(tx, live);

    // As the account's user: what's queued to push is what they made.
    const backedUp = listSyncLedgers(tx).map((ledger) => ledger.ledgerId);
    for (const ledgerId of new Set([...shared, ...backedUp])) {
      deleteSyncLedger(tx, ledgerId);
      followLedger(tx, ledgerId, { includeDeleted: true });
    }
  });
}
