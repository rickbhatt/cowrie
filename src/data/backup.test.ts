import { migrate } from "drizzle-orm/expo-sqlite/migrator";
import { copyFileSync, existsSync, writeFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

import { newId } from "@/db/id";
import migrations from "@/db/migrations/migrations";
import {
  insertGoal,
  insertGoalEntry,
  softDeleteGoal,
  updateGoal,
} from "@/db/mutations/goals.mutations";
import {
  listGoalEntries,
  listGoals,
  nextGoalSortOrder,
} from "@/db/queries/goals.queries";
import { DEFAULT_CATEGORIES } from "@/db/seed";
import { openTestDbFile } from "@/db/test-db";
import { SETTING_KEYS } from "@/db/models/settings.models";
import { setSetting } from "@/db/mutations/settings.mutations";
import type { ExpenseInput, LedgerInput } from "@/types";

import {
  applyRestore,
  backupFileName,
  cancelRestore,
  exportBackup,
  prepareRestore,
  takeRestoreNotice,
} from "./backup";
import { addCategory, listCategories } from "./categories";
import { getCycleForDate, getPeriod, listCycles } from "./cycles";
import { getDatabase, setDatabase } from "./database";
import {
  addExpense,
  deleteExpense,
  getExpense,
  listExpenses,
  sumExpenses,
  updateExpense,
} from "./expenses";
import { addIncome, deleteIncome, getIncome, listIncomes } from "./incomes";
import { getGoals, getPinnedGoal, pinGoal } from "./goals";
import { getActiveLedger } from "./ledgers";
import { createLedger, deleteLedger, updateLedger } from "./ledger-edits";
import { listLedgers } from "./ledger-list";
import { getSession } from "./session";
import { getThemePreference, setThemePreference } from "./settings";
import { coverCycles, setupData, tempPath } from "./test-utils";

const TODAY = "2026-11-26";
const EXPORTED_AT = new Date("2026-11-26T10:30:00Z");

const NOT_A_BACKUP = "This isn’t a backup file.";
const DAMAGED = "This backup file is damaged and can’t be restored.";
const TOO_NEW =
  "This backup is from a newer version of the app. Update the app, then restore it.";

/**
 * A database with a cycle, some entries (one deleted) and a theme set, exported. Returns
 * the seed and the backup file's path.
 */
async function exportWithData() {
  const seed = await setupData();
  coverCycles(TODAY);
  const categoryId = listCategories()[0].id;
  const expense = (overrides: Partial<ExpenseInput> = {}): ExpenseInput => ({
    amountPaise: 25_000,
    date: TODAY,
    categoryId,
    paymentMethod: "upi",
    ...overrides,
  });
  addExpense(expense({ note: "Chai" }));
  addExpense(expense({ amountPaise: 1_20_000, paymentMethod: "card" }));
  deleteExpense(addExpense(expense({ note: "Mistake" })));
  addIncome({ amountPaise: 50_00_000, date: TODAY, note: "Pay" });
  setThemePreference("dark");
  return { ...seed, file: exportBackup(TODAY, EXPORTED_AT) };
}

/** A copy of `file`, as the document picker leaves one in the cache (restore moves it). */
function picked(file: string): string {
  const copy = tempPath("picked.db");
  copyFileSync(file, copy);
  return copy;
}

/** A copy of a backup with raw SQL run on it (foreign keys off, as a hand edit would be). */
function editedBackup(file: string, statements: string): string {
  const copy = picked(file);
  const raw = new DatabaseSync(copy, { enableForeignKeyConstraints: false });
  raw.exec(statements);
  raw.close();
  return copy;
}

/** Makes a copy of a backup the data layer's database, as a phone holding that data. */
function setDatabaseTo(file: string): void {
  setDatabase(openTestDbFile(picked(file)).db);
}

function settingIn(file: string, key: string): string | undefined {
  const raw = new DatabaseSync(file);
  const row = raw
    .prepare("SELECT value FROM settings WHERE key = ?")
    .get(key) as { value: string } | undefined;
  raw.close();
  return row?.value;
}

/** Adds a goal with one manual deposit to the data layer's database; returns their ids. */
function addGoalWithEntry(name: string) {
  const db = getDatabase();
  const { userId } = getSession(db);
  const goalId = newId();
  const entryId = newId();
  insertGoal(db, {
    id: goalId,
    name,
    icon: "plane",
    color: "teal",
    targetPaise: 50_000_00,
    countsFrom: TODAY,
    sortOrder: nextGoalSortOrder(db, userId),
    createdBy: userId,
  });
  insertGoalEntry(db, {
    id: entryId,
    goalId,
    kind: "manual",
    date: TODAY,
    amountPaise: 2_000_00,
    createdBy: userId,
  });
  return { goalId, entryId };
}

const goalsNow = () =>
  listGoals(getDatabase(), getSession(getDatabase()).userId);

/**
 * A database as the first `count` migrations left it, seeded the way the app did then
 * (`seedDatabase` writes today's columns, so it's raw SQL). Returns the file and the seed.
 */
async function oldBackup(name: string, count: number) {
  const file = tempPath(name);
  const old = openTestDbFile(file);
  old.raw.exec("PRAGMA foreign_keys = ON;");
  await migrate(old.db, {
    ...migrations,
    journal: {
      ...migrations.journal,
      entries: migrations.journal.entries.slice(0, count),
    },
  });
  const seed = { userId: newId(), ledgerId: newId() };
  const run = (sql: string, ...params: (string | number)[]) =>
    old.raw.prepare(sql).run(...params);
  run(
    "INSERT INTO users (id, name, created_at, updated_at) VALUES (?, 'Me', 0, 0)",
    seed.userId,
  );
  run(
    `INSERT INTO ledgers (id, name, owner_id, created_at, updated_at)
     VALUES (?, 'Personal', ?, 0, 0)`,
    seed.ledgerId,
    seed.userId,
  );
  run(
    `INSERT INTO ledger_members (ledger_id, user_id, role, joined_at, created_at, updated_at)
     VALUES (?, ?, 'owner', 0, 0, 0)`,
    seed.ledgerId,
    seed.userId,
  );
  DEFAULT_CATEGORIES.forEach((category, index) =>
    run(
      `INSERT INTO categories (id, ledger_id, name, icon, color, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, 0)`,
      newId(),
      seed.ledgerId,
      category.name,
      category.icon,
      category.color,
      index,
    ),
  );
  run(
    "INSERT INTO settings (key, value) VALUES ('local_user_id', ?), ('active_ledger_id', ?)",
    seed.userId,
    seed.ledgerId,
  );
  return { file, raw: old.raw, seed };
}

const NEWER_MIGRATION =
  "INSERT INTO __drizzle_migrations (hash, created_at) VALUES ('future', 99999999999999)";

describe("exportBackup", () => {
  it("copies the whole database to a dated file, stamped with when it was made", async () => {
    const { file } = await exportWithData();

    expect(backupFileName(TODAY)).toBe("cowrie-backup-2026-11-26.db");
    expect(file.endsWith(backupFileName(TODAY))).toBe(true);
    expect(settingIn(file, "backup_exported_at")).toBe(
      EXPORTED_AT.toISOString(),
    );

    const raw = new DatabaseSync(file);
    const count = (table: string) =>
      (raw.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number })
        .n;
    // Every row, soft-deleted ones and drizzle's migrations included.
    expect(count("expenses")).toBe(3);
    expect(count("__drizzle_migrations")).toBe(
      migrations.journal.entries.length,
    );
    raw.close();
  });
});

describe("restore", () => {
  it("swaps the backup in for the live database, ids and timestamps kept", async () => {
    const original = await exportWithData();
    const originalExpenses = listExpenses({ includeDeleted: true });

    // A fresh install: its own seeded user, ledger and categories.
    const fresh = await setupData();
    const prepared = await prepareRestore(picked(original.file));

    expect(prepared.preview).toEqual({ exportedAt: EXPORTED_AT });
    // Preparing doesn't touch the live database.
    expect(getActiveLedger().id).toBe(fresh.ledgerId);

    applyRestore(prepared);

    expect(getSession(getDatabase())).toEqual({
      userId: original.userId,
      ledgerId: original.ledgerId,
    });
    expect(listExpenses({ includeDeleted: true })).toEqual(originalExpenses);
    expect(sumExpenses()).toBe(1_45_000);
    expect(listIncomes()).toHaveLength(1);
    expect(getThemePreference()).toBe("dark");
    // The export stamp is gone; "Backup restored" shows once, on the next launch.
    expect(settingIn(prepared.uri, "backup_exported_at")).toBeUndefined();
    expect(takeRestoreNotice()).toBe(true);
    expect(takeRestoreNotice()).toBe(false);
  });

  it("migrates a backup from an older version", async () => {
    // A database as 0002 left it, before 0003 renamed the "bag" icon to "cart".
    const { file, raw, seed } = await oldBackup("old.db", 3);
    raw.exec("UPDATE categories SET icon = 'bag' WHERE name = 'Shopping'");
    raw.close();

    await setupData();
    const prepared = await prepareRestore(file);
    expect(prepared.preview.exportedAt).toBeNull();
    applyRestore(prepared);

    expect(getActiveLedger().id).toBe(seed.ledgerId);
    const categories = listCategories({ includeHidden: true });
    expect(categories.find((c) => c.name === "Shopping")?.icon).toBe("cart");
    // 0003 adds "Miscellaneous" only to a ledger without one: no duplicate.
    expect(categories.filter((c) => c.name === "Miscellaneous")).toHaveLength(
      1,
    );
  });

  it("drops a column a later migration removed (incomes' type, before 0002)", async () => {
    const { file, raw, seed } = await oldBackup("older.db", 2);
    raw
      .prepare(
        `INSERT INTO incomes (id, ledger_id, amount_paise, date, type, created_by, created_at, updated_at)
         VALUES ('i1', ?, 100, '2026-11-01', 'salary', ?, 0, 0)`,
      )
      .run(seed.ledgerId, seed.userId);
    raw.close();

    await setupData();
    applyRestore(await prepareRestore(file));
    const incomes = listIncomes({ includeDeleted: true });
    expect(incomes).toHaveLength(1);
    expect(incomes[0]).not.toHaveProperty("type");
  });

  it("moves goals off the ledger onto their user (before 0005)", async () => {
    const { file, raw, seed } = await oldBackup("goals.db", 5);
    raw
      .prepare(
        `INSERT INTO goals (id, ledger_id, name, icon, color, target_paise, counts_from, sort_order, created_by, created_at, updated_at)
         VALUES ('g1', ?, 'Goa trip', 'plane', 'teal', 5000000, ?, 0, ?, 0, 0)`,
      )
      .run(seed.ledgerId, TODAY, seed.userId);
    raw
      .prepare(
        `INSERT INTO goal_entries (id, ledger_id, goal_id, kind, date, amount_paise, created_by, created_at, updated_at)
         VALUES ('e1', ?, 'g1', 'manual', ?, 200000, ?, 0, 0)`,
      )
      .run(seed.ledgerId, TODAY, seed.userId);
    raw
      .prepare("INSERT INTO settings (key, value) VALUES (?, 'g1')")
      .run(`pinned_goal_id:${seed.ledgerId}`);
    raw.close();

    await setupData();
    applyRestore(await prepareRestore(file));

    // The only ledger becomes the Personal one; the pin is now one per user.
    expect(getActiveLedger()).toMatchObject({
      id: seed.ledgerId,
      isPersonal: true,
    });
    const [goal] = getGoals(TODAY);
    expect(goal.goal).toMatchObject({ id: "g1", createdBy: seed.userId });
    expect(goal.goal).not.toHaveProperty("ledgerId");
    expect(goal.deposits.map((d) => d.id)).toEqual(["e1"]);
    expect(goal.isPinned).toBe(true);
    expect(getPinnedGoal(TODAY)?.goal.id).toBe("g1");
  });

  it("keeps cycles and turns every ledger switch on (before 0006)", async () => {
    const { file, raw, seed } = await oldBackup("switches.db", 6);
    raw
      .prepare(
        `INSERT INTO cycles (id, ledger_id, start_date, end_date, budget_paise, created_at, updated_at)
         VALUES ('c1', ?, '2026-11-14', '2026-12-13', 3000000, 0, 0)`,
      )
      .run(seed.ledgerId);
    // Up to 0005 the ledger was already marked Personal.
    raw.exec("UPDATE ledgers SET is_personal = 1");
    raw.close();

    await setupData();
    applyRestore(await prepareRestore(file));
    expect(getActiveLedger()).toMatchObject({
      id: seed.ledgerId,
      isPersonal: true,
      usesCycles: true,
      tracksIncome: true,
      tracksBudget: true,
      icon: "user",
      color: "indigo",
      goalPauses: [],
    });
    expect(getCycleForDate("2026-11-20")).toMatchObject({
      id: "c1",
      startDate: "2026-11-14",
      endDate: "2026-12-13",
      budgetPaise: 30_000_00,
    });
  });

  it("rejects a backup from a newer version", async () => {
    const { file } = await exportWithData();
    await expect(
      prepareRestore(editedBackup(file, NEWER_MIGRATION)),
    ).rejects.toThrow(TOO_NEW);
  });

  it("rejects files that aren't backups", async () => {
    await setupData();
    const text = tempPath("notes.db");
    writeFileSync(text, "just some text, not a database at all");
    const otherDb = tempPath("other.db");
    const raw = new DatabaseSync(otherDb);
    raw.exec("CREATE TABLE things (id TEXT)");
    raw.close();

    await expect(prepareRestore(text)).rejects.toThrow(NOT_A_BACKUP);
    await expect(prepareRestore(otherDb)).rejects.toThrow(NOT_A_BACKUP);
  });

  it("rejects damaged backups and leaves the live database alone", async () => {
    const { file } = await exportWithData();
    const fresh = await setupData();
    const brokenLink = editedBackup(
      file,
      "UPDATE expenses SET category_id = 'no-such-category'",
    );
    const noLedger = editedBackup(
      file,
      "DELETE FROM settings WHERE key = 'active_ledger_id'",
    );
    for (const bad of [brokenLink, noLedger]) {
      await expect(prepareRestore(bad)).rejects.toThrow(DAMAGED);
    }
    expect(getActiveLedger().id).toBe(fresh.ledgerId);
  });

  it("deletes the working copy when a restore fails or is cancelled", async () => {
    const { file } = await exportWithData();
    const newer = editedBackup(file, NEWER_MIGRATION);
    await expect(prepareRestore(newer)).rejects.toThrow();
    // The picked copy was moved to the working copy, and that's gone too.
    expect(existsSync(newer)).toBe(false);

    const prepared = await prepareRestore(picked(file));
    expect(existsSync(prepared.uri)).toBe(true);
    cancelRestore(prepared);
    expect(existsSync(prepared.uri)).toBe(false);
  });
});

describe("restore merges this phone's data", () => {
  /** Restores `file` over whatever the data layer has now. */
  async function restore(file: string) {
    applyRestore(await prepareRestore(picked(file)));
  }

  const categoryId = (name: string) =>
    listCategories({ includeHidden: true }).find((c) => c.name === name)!.id;

  it("keeps entries added on this phone, moved onto the backup's ledger and categories", async () => {
    const original = await exportWithData();
    const backupGroceries = categoryId("Groceries");

    await setupData();
    coverCycles(TODAY);
    const expenseId = addExpense({
      amountPaise: 9_900,
      date: TODAY,
      categoryId: categoryId("Groceries"),
      paymentMethod: "cash",
      note: "Added before restoring",
    });
    const incomeId = addIncome({ amountPaise: 1_000_00, date: TODAY });
    await restore(original.file);

    expect(getActiveLedger().id).toBe(original.ledgerId);
    expect(getExpense(expenseId)).toMatchObject({
      ledgerId: original.ledgerId,
      createdBy: original.userId,
      categoryId: backupGroceries,
      note: "Added before restoring",
    });
    expect(getIncome(incomeId)?.ledgerId).toBe(original.ledgerId);
    expect(sumExpenses()).toBe(1_45_000 + 9_900);
    expect(listIncomes()).toHaveLength(2);
    // Categories matched by name: no second "Groceries".
    const names = listCategories({ includeHidden: true }).map((c) => c.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it("adds a category only this phone has, at the end", async () => {
    const original = await exportWithData();
    const before = listCategories({ includeHidden: true }).length;

    await setupData();
    const pets = addCategory({ name: "Pets", icon: "paw", color: "teal" });
    await restore(original.file);

    const categories = listCategories({ includeHidden: true });
    expect(categories).toHaveLength(before + 1);
    expect(categories.at(-1)).toMatchObject({
      id: pets,
      name: "Pets",
      ledgerId: original.ledgerId,
    });
  });

  it("keeps the newer side of a row both have (this phone's own older backup)", async () => {
    const { file, raw } = await exportWithData();
    const [kept] = listExpenses();
    const [income] = listIncomes();
    updateExpense(kept.id, { note: "Edited after the backup" });
    deleteIncome(income.id);
    // Edits land in the same millisecond as the export in a fast test; make them later.
    raw.exec("UPDATE expenses SET updated_at = updated_at + 1000");
    raw.exec("UPDATE incomes SET updated_at = updated_at + 1000");

    await restore(file);
    expect(getExpense(kept.id)?.note).toBe("Edited after the backup");
    expect(listIncomes()).toHaveLength(0);
    expect(listExpenses({ includeDeleted: true })).toHaveLength(3);
  });

  it("adds earlier cycles for entries older than the backup's first cycle", async () => {
    const original = await exportWithData();
    const backupFirst = listCycles().at(-1)!;

    await setupData();
    coverCycles(TODAY);
    addExpense({
      amountPaise: 5_000,
      date: "2026-09-15",
      categoryId: listCategories()[0].id,
      paymentMethod: "upi",
    });
    await restore(original.file);

    const cycles = listCycles();
    expect(cycles.at(-1)!.startDate <= "2026-09-15").toBe(true);
    expect(cycles.at(-1)!.startDate < backupFirst.startDate).toBe(true);
    // Back to back: each cycle starts the day after the one before it ends.
    expect(cycles.length).toBeGreaterThan(1);
  });

  it("takes this phone's cycles when the backup has none", async () => {
    await setupData();
    const empty = exportBackup(TODAY, EXPORTED_AT);

    await setupData();
    coverCycles(TODAY);
    const mine = listCycles().map((c) => [c.startDate, c.endDate]);
    await restore(empty);
    expect(listCycles().map((c) => [c.startDate, c.endDate])).toEqual(mine);
  });

  it("keeps the backup's settings and adds ones only this phone has", async () => {
    const withDark = await exportWithData();
    await setupData();
    setThemePreference("light");
    await restore(withDark.file);
    expect(getThemePreference()).toBe("dark");

    await setupData();
    const noTheme = exportBackup(TODAY, EXPORTED_AT);
    await setupData();
    setThemePreference("light");
    await restore(noTheme);
    expect(getThemePreference()).toBe("light");
  });

  it("keeps the backup's goals and adds this phone's, with their entries", async () => {
    await setupData();
    const inBackup = addGoalWithEntry("Goa trip");
    const original = { ...getSession(getDatabase()) };
    const file = exportBackup(TODAY, EXPORTED_AT);

    await setupData();
    const mine = addGoalWithEntry("Emergency fund");
    await restore(file);

    expect(goalsNow().map((g) => [g.id, g.sortOrder])).toEqual([
      [inBackup.goalId, 0],
      [mine.goalId, 1],
    ]);
    expect(goalsNow()[1]).toMatchObject({ createdBy: original.userId });
    const [entry] = listGoalEntries(getDatabase(), mine.goalId);
    expect(entry).toMatchObject({
      id: mine.entryId,
      createdBy: original.userId,
      amountPaise: 2_000_00,
    });
    expect(listGoalEntries(getDatabase(), inBackup.goalId)).toHaveLength(1);
  });

  it("moves this phone's pinned goal over, unless the backup has one pinned", async () => {
    await setupData();
    const file = exportBackup(TODAY, EXPORTED_AT);
    await setupData();
    const mine = addGoalWithEntry("Emergency fund");
    pinGoal(mine.goalId);
    await restore(file);
    expect(getPinnedGoal(TODAY)?.goal.id).toBe(mine.goalId);

    await setupData();
    const theirs = addGoalWithEntry("Goa trip");
    pinGoal(theirs.goalId);
    const pinnedFile = exportBackup(TODAY, EXPORTED_AT);
    await setupData();
    pinGoal(addGoalWithEntry("New phone").goalId);
    await restore(pinnedFile);
    expect(getPinnedGoal(TODAY)?.goal.id).toBe(theirs.goalId);
  });

  it("keeps the newer side of a goal both have, deletions included", async () => {
    const { raw } = await setupData();
    const renamed = addGoalWithEntry("Goa trip");
    const deleted = addGoalWithEntry("New phone");
    const file = exportBackup(TODAY, EXPORTED_AT);

    updateGoal(getDatabase(), renamed.goalId, { name: "Goa trip 2027" });
    softDeleteGoal(getDatabase(), deleted.goalId);
    raw.exec("UPDATE goals SET updated_at = updated_at + 1000");
    raw.exec("UPDATE goal_entries SET updated_at = updated_at + 1000");

    await restore(file);
    expect(goalsNow().map((g) => g.name)).toEqual(["Goa trip 2027"]);
    expect(listGoalEntries(getDatabase(), deleted.goalId)).toEqual([]);
  });

  describe("with more than one ledger", () => {
    const TRIP: LedgerInput = {
      name: "Goa trip",
      icon: "plane",
      color: "blue",
      usesCycles: false,
      tracksIncome: false,
      tracksBudget: true,
      startDate: "2026-11-20",
      endDate: "2026-11-30",
      budgetPaise: 60_000_00,
    };
    const activate = (id: string) =>
      setSetting(getDatabase(), SETTING_KEYS.activeLedgerId, id);
    const spend = (note: string) =>
      addExpense({
        amountPaise: 5_000,
        date: TODAY,
        categoryId: categoryId("Groceries"),
        paymentMethod: "upi",
        note,
      });
    const names = () => listLedgers(TODAY).map((l) => l.ledger.name);
    /** Edits land in the same millisecond as the export in a fast test; make them later. */
    const makeLater = (
      raw: Awaited<ReturnType<typeof setupData>>["raw"],
      ...tables: string[]
    ) => {
      for (const table of tables)
        raw.exec(`UPDATE ${table} SET updated_at = updated_at + 1000`);
    };

    it("adds a ledger only this phone has, whole", async () => {
      const original = await exportWithData();
      await setupData();
      coverCycles(TODAY);
      const personalExpense = spend("Personal");
      const trip = createLedger(TRIP, TODAY);
      activate(trip);
      const order = listCategories().map((c) => c.id);
      const tripExpense = spend("Trip");
      await restore(original.file);

      // The backup's active ledger (its Personal) stays active.
      expect(getActiveLedger().id).toBe(original.ledgerId);
      expect(names()).toEqual(["Personal", "Goa trip"]);
      expect(getExpense(personalExpense)?.ledgerId).toBe(original.ledgerId);
      expect(getExpense(tripExpense)).toMatchObject({
        ledgerId: trip,
        createdBy: original.userId,
      });
      expect(getPeriod(trip)).toMatchObject({
        startDate: "2026-11-20",
        endDate: "2026-11-30",
        budgetPaise: 60_000_00,
      });
      activate(trip);
      expect(getActiveLedger().ownerId).toBe(original.userId);
      expect(listCategories().map((c) => c.id)).toEqual(order);
      expect(listExpenses().map((e) => e.note)).toEqual(["Trip"]);
    });

    it("merges Personal into Personal when another ledger is active in the backup", async () => {
      const original = await setupData();
      coverCycles(TODAY);
      const trip = createLedger(TRIP, TODAY);
      activate(trip);
      const file = exportBackup(TODAY, EXPORTED_AT);

      await setupData();
      coverCycles(TODAY);
      const mine = spend("Personal");
      await restore(file);

      expect(getActiveLedger().id).toBe(trip);
      expect(getExpense(mine)?.ledgerId).toBe(original.ledgerId);
      expect(listExpenses()).toHaveLength(0);
    });

    it("takes a shared id's row and cycles from the side that changed last", async () => {
      const { raw } = await setupData();
      coverCycles(TODAY);
      const trip = createLedger(TRIP, TODAY);
      const older = exportBackup(TODAY, EXPORTED_AT);
      updateLedger(
        trip,
        {
          name: "Goa and Hampi",
          period: { endDate: "2026-12-05", budgetPaise: null },
        },
        TODAY,
      );
      makeLater(raw, "ledgers", "cycles");
      const newer = exportBackup(TODAY, EXPORTED_AT);

      await restore(older);
      const edited = { endDate: "2026-12-05", budgetPaise: null };
      expect(names()).toEqual(["Personal", "Goa and Hampi"]);
      expect(getPeriod(trip)).toMatchObject(edited);

      // The other way round: this phone holds the older copy.
      setDatabaseTo(older);
      expect(names()).toEqual(["Personal", "Goa trip"]);
      await restore(newer);
      expect(names()).toEqual(["Personal", "Goa and Hampi"]);
      expect(getPeriod(trip)).toMatchObject(edited);
    });

    it("keeps a later deletion, and falls back to Personal if it was active", async () => {
      const { raw, ledgerId } = await setupData();
      coverCycles(TODAY);
      const trip = createLedger(TRIP, TODAY);
      activate(trip);
      const file = exportBackup(TODAY, EXPORTED_AT);
      deleteLedger(trip);
      makeLater(raw, "ledgers");
      await restore(file);

      expect(names()).toEqual(["Personal"]);
      expect(getActiveLedger().id).toBe(ledgerId);
    });

    it("restores a ledger only the backup has", async () => {
      await setupData();
      coverCycles(TODAY);
      createLedger(TRIP, TODAY);
      const file = exportBackup(TODAY, EXPORTED_AT);
      await setupData();
      await restore(file);
      expect(names()).toEqual(["Personal", "Goa trip"]);
    });
  });
});
