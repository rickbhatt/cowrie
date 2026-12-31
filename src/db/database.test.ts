import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/expo-sqlite/migrator";

import { SYNCED_TABLES } from "@/domain/entries";
import { CATEGORY_COLOR_KEYS } from "@/theme/categories";
import { isCategoryIcon } from "@/theme/category-icons";

import { newId } from "./id";
import { insertCycles } from "./mutations/cycles.mutations";
import {
  insertGoal,
  insertGoalEntry,
  softDeleteGoal,
  updateGoal,
} from "./mutations/goals.mutations";
import {
  getCycle,
  getLatestPeriod,
  listCycles,
  listPeriods,
} from "./queries/cycles.queries";
import {
  getCycleOverride,
  listGoalEntries,
  listGoals,
  listUserGoalEntries,
  nextGoalSortOrder,
} from "./queries/goals.queries";
import migrations from "./migrations/migrations";
import * as schema from "./schema";
import { DEFAULT_CATEGORIES, DEFAULT_LEDGER_NAME, seedDatabase } from "./seed";
import { createTestDb } from "./test-db";

const TABLES = [
  "categories",
  "cycles",
  "expenses",
  "goal_entries",
  "goals",
  "incomes",
  "ledger_members",
  "ledgers",
  "settings",
  "sync_ledgers",
  "sync_outbox",
  "users",
];

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

async function seededDb() {
  const handle = await createTestDb();
  const seed = seedDatabase(handle.db);
  return { ...handle, seed };
}

function count(
  raw: Awaited<ReturnType<typeof createTestDb>>["raw"],
  table: string,
) {
  return (
    raw.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }
  ).n;
}

describe("migrations", () => {
  it("create every table on a fresh database", async () => {
    const { raw } = await createTestDb();
    const names = (
      raw
        .prepare(
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '__drizzle%' ORDER BY name",
        )
        .all() as { name: string }[]
    ).map((row) => row.name);
    expect(names).toEqual(TABLES);
  });

  // A migration that recreates a table drops its triggers without a word.
  it("leave every synced table noting its changes for sync", async () => {
    const { raw } = await createTestDb();
    const triggers = (
      raw
        .prepare("SELECT name FROM sqlite_master WHERE type = 'trigger'")
        .all() as { name: string }[]
    ).map((row) => row.name);
    for (const table of SYNCED_TABLES) {
      expect(triggers).toContain(`sync_${table}_update`);
    }
    for (const table of ["categories", "cycles", "incomes", "expenses"]) {
      expect(triggers).toContain(`sync_${table}_insert`);
    }
  });

  it("are a no-op when run again", async () => {
    const { db, raw } = await createTestDb();
    await migrate(db, migrations);
    expect(count(raw, "__drizzle_migrations")).toBe(
      migrations.journal.entries.length,
    );
  });
});

describe("0003 category icons", () => {
  function runMigration(raw: Awaited<ReturnType<typeof createTestDb>>["raw"]) {
    for (const statement of migrations.migrations.m0003.split(
      "--> statement-breakpoint",
    )) {
      raw.exec(statement);
    }
  }

  async function oldInstall() {
    const handle = await seededDb();
    // A ledger as seeded before T44: bag/heart icons, a "tag" category, no Miscellaneous.
    handle.raw.exec(`
      DELETE FROM categories WHERE name = 'Miscellaneous';
      UPDATE categories SET icon = 'bag' WHERE name = 'Shopping';
      UPDATE categories SET icon = 'heart' WHERE name = 'Health';
      INSERT INTO categories (id, ledger_id, name, icon, color, sort_order, is_hidden, created_at, updated_at)
        VALUES ('pets', '${handle.seed.ledgerId}', 'Pets', 'tag', 'orange', 20, 0, 0, 0);
    `);
    return handle;
  }

  function iconOf(
    raw: Awaited<ReturnType<typeof createTestDb>>["raw"],
    name: string,
  ) {
    return (
      raw.prepare("SELECT icon FROM categories WHERE name = ?").get(name) as {
        icon: string;
      }
    ).icon;
  }

  it("moves removed icons to their replacements and unknown ones to misc", async () => {
    const { raw } = await oldInstall();
    runMigration(raw);
    expect(iconOf(raw, "Shopping")).toBe("cart");
    expect(iconOf(raw, "Health")).toBe("medkit");
    expect(iconOf(raw, "Pets")).toBe("misc");
    expect(iconOf(raw, "Groceries")).toBe("basket");
  });

  it("adds Miscellaneous once, last, with a UUID", async () => {
    const { db, raw, seed } = await oldInstall();
    runMigration(raw);
    runMigration(raw);
    const rows = db
      .select()
      .from(schema.categories)
      .orderBy(schema.categories.sortOrder)
      .all();
    const misc = rows.filter((row) => row.name === "Miscellaneous");
    expect(misc).toHaveLength(1);
    expect(misc[0]).toMatchObject({
      ledgerId: seed.ledgerId,
      icon: "misc",
      color: "indigo",
      sortOrder: 21,
      isHidden: false,
      deletedAt: null,
    });
    expect(misc[0]!.id).toMatch(UUID);
    expect(rows.at(-1)!.name).toBe("Miscellaneous");
  });

  it("adds nothing on a fresh database", async () => {
    const { raw } = await createTestDb();
    expect(count(raw, "categories")).toBe(0);
  });
});

describe("seedDatabase", () => {
  it("creates the local user, the Personal ledger and its owner membership", async () => {
    const { db, seed } = await seededDb();
    expect(seed.seeded).toBe(true);
    expect(seed.userId).toMatch(UUID);
    expect(seed.ledgerId).toMatch(UUID);

    const ledger = db.select().from(schema.ledgers).get();
    expect(ledger).toMatchObject({
      id: seed.ledgerId,
      name: DEFAULT_LEDGER_NAME,
      ownerId: seed.userId,
      isPersonal: true,
      usesCycles: true,
      tracksIncome: true,
      tracksBudget: true,
      icon: "user",
      color: "indigo",
      currency: "INR",
      cycleStartDay: 1,
      deletedAt: null,
    });
    expect(ledger?.createdAt).toBeInstanceOf(Date);
    // One Personal ledger per owner.
    expect(() =>
      db
        .insert(schema.ledgers)
        .values({
          id: newId(),
          name: "Second",
          ownerId: seed.userId,
          isPersonal: true,
        })
        .run(),
    ).toThrow(/UNIQUE/);

    expect(db.select().from(schema.ledgerMembers).all()).toEqual([
      expect.objectContaining({
        ledgerId: seed.ledgerId,
        userId: seed.userId,
        role: "owner",
      }),
    ]);
  });

  it("creates the default categories in order, with known icons and colours", async () => {
    const { db, seed } = await seededDb();
    const rows = db
      .select()
      .from(schema.categories)
      .orderBy(schema.categories.sortOrder)
      .all();

    expect(rows.map((row) => row.name)).toEqual([
      "Food & Dining",
      "Groceries",
      "Transport",
      "Rent",
      "Bills & Utilities",
      "Shopping",
      "Health",
      "Entertainment",
      "Subscriptions",
      "Miscellaneous",
    ]);
    for (const row of rows) {
      expect(row.ledgerId).toBe(seed.ledgerId);
      expect(row.isHidden).toBe(false);
      expect(isCategoryIcon(row.icon)).toBe(true);
      expect(CATEGORY_COLOR_KEYS).toContain(row.color);
    }
    // Every hue is taken by the others, so Miscellaneous shares one.
    const named = rows.filter((row) => row.name !== "Miscellaneous");
    expect(new Set(named.map((row) => row.color)).size).toBe(
      DEFAULT_CATEGORIES.length - 1,
    );
  });

  it("stores the local user and active ledger in settings", async () => {
    const { db, seed } = await seededDb();
    expect(
      Object.fromEntries(
        db
          .select()
          .from(schema.settings)
          .all()
          .map((row) => [row.key, row.value]),
      ),
    ).toEqual({
      [schema.SETTING_KEYS.localUserId]: seed.userId,
      [schema.SETTING_KEYS.activeLedgerId]: seed.ledgerId,
    });
  });

  it("is idempotent", async () => {
    const { db, raw, seed } = await seededDb();
    const again = seedDatabase(db);

    expect(again).toEqual({ ...seed, seeded: false });
    expect(count(raw, "users")).toBe(1);
    expect(count(raw, "ledgers")).toBe(1);
    expect(count(raw, "ledger_members")).toBe(1);
    expect(count(raw, "categories")).toBe(DEFAULT_CATEGORIES.length);
    expect(count(raw, "settings")).toBe(2);
  });

  it("rolls back everything if a step fails", async () => {
    const { db, raw } = await createTestDb();
    // A clashing settings key makes the last insert fail.
    raw.exec("INSERT INTO settings (key, value) VALUES ('local_user_id', 'x')");

    expect(() => seedDatabase(db)).toThrow();
    expect(count(raw, "users")).toBe(0);
    expect(count(raw, "categories")).toBe(0);
  });
});

describe("smoke: entries", () => {
  it("round-trips an expense, an income and a cycle", async () => {
    const { db, seed } = await seededDb();
    const category = db.select().from(schema.categories).get()!;

    db.insert(schema.cycles)
      .values({
        id: newId(),
        ledgerId: seed.ledgerId,
        startDate: "2026-10-25",
        endDate: "2026-11-24",
        budgetPaise: 3_000_000,
      })
      .run();
    db.insert(schema.incomes)
      .values({
        id: newId(),
        ledgerId: seed.ledgerId,
        amountPaise: 4_000_000,
        date: "2026-10-25",
        createdBy: seed.userId,
      })
      .run();
    const expenseId = newId();
    db.insert(schema.expenses)
      .values({
        id: expenseId,
        ledgerId: seed.ledgerId,
        amountPaise: 45_050,
        date: "2026-11-02",
        categoryId: category.id,
        paymentMethod: "upi",
        note: "Lunch",
        createdBy: seed.userId,
      })
      .run();

    const expense = db
      .select()
      .from(schema.expenses)
      .where(eq(schema.expenses.id, expenseId))
      .get();
    expect(expense).toMatchObject({
      amountPaise: 45_050,
      date: "2026-11-02",
      paymentMethod: "upi",
      deletedAt: null,
    });
    expect(expense?.updatedAt).toBeInstanceOf(Date);
    expect(db.select().from(schema.incomes).all()).toHaveLength(1);
    expect(db.select().from(schema.cycles).get()?.budgetPaise).toBe(3_000_000);
  });

  it("rejects invalid rows", async () => {
    const { db, seed } = await seededDb();
    const category = db.select().from(schema.categories).get()!;
    const expense = {
      id: newId(),
      ledgerId: seed.ledgerId,
      amountPaise: 100,
      date: "2026-11-02",
      categoryId: category.id,
      paymentMethod: "cash" as const,
      createdBy: seed.userId,
    };
    const insert = (overrides: Record<string, unknown>) => () =>
      db
        .insert(schema.expenses)
        .values({ ...expense, id: newId(), ...overrides })
        .run();

    expect(insert({})).not.toThrow();
    expect(insert({ amountPaise: 0 })).toThrow(/CHECK/);
    expect(insert({ date: "02/11/2026" })).toThrow(/CHECK/);
    expect(insert({ paymentMethod: "cheque" })).toThrow(/CHECK/);
    expect(insert({ categoryId: newId() })).toThrow(/FOREIGN KEY/);

    const cycle = { ledgerId: seed.ledgerId, startDate: "2026-10-25" };
    db.insert(schema.cycles)
      .values({ id: newId(), ...cycle, endDate: "2026-11-24" })
      .run();
    // One live cycle per start date; the end can't precede the start.
    expect(() =>
      db
        .insert(schema.cycles)
        .values({ id: newId(), ...cycle, endDate: "2026-11-20" })
        .run(),
    ).toThrow(/UNIQUE/);
    expect(() =>
      db
        .insert(schema.cycles)
        .values({
          id: newId(),
          ledgerId: seed.ledgerId,
          startDate: "2026-12-25",
          endDate: "2026-12-01",
        })
        .run(),
    ).toThrow(/CHECK/);
  });
});

describe("open-ended periods", () => {
  it("are stored without an end date; only the period queries return them", async () => {
    const { db, seed } = await seededDb();
    const id = newId();
    insertCycles(db, [
      {
        id,
        ledgerId: seed.ledgerId,
        startDate: "2026-12-03",
        endDate: null,
        budgetPaise: 60_000_00,
      },
    ]);
    expect(db.select().from(schema.cycles).get()).toMatchObject({
      id,
      endDate: null,
      budgetPaise: 60_000_00,
    });
    expect(listPeriods(db, seed.ledgerId)).toHaveLength(1);
    expect(getLatestPeriod(db, seed.ledgerId)?.id).toBe(id);
    expect(listCycles(db, seed.ledgerId)).toEqual([]);
    expect(getCycle(db, id)).toBeUndefined();
  });
});

describe("goals", () => {
  async function withGoal() {
    const handle = await seededDb();
    const { userId } = handle.seed;
    const goalId = newId();
    insertGoal(handle.db, {
      id: goalId,
      name: "Goa trip",
      icon: "plane",
      color: "teal",
      targetPaise: 50_000_00,
      countsFrom: "2026-11-14",
      createdBy: userId,
    });
    const entry = (
      overrides: Partial<Parameters<typeof insertGoalEntry>[1]> = {},
    ) => {
      const id = newId();
      insertGoalEntry(handle.db, {
        id,
        goalId,
        kind: "manual",
        date: "2026-11-20",
        amountPaise: 1_000_00,
        createdBy: userId,
        ...overrides,
      });
      return id;
    };
    return { ...handle, goalId, entry };
  }

  it("round-trips a goal with its defaults", async () => {
    const { db, seed, goalId } = await withGoal();
    const [goal] = listGoals(db, seed.userId);
    expect(goal).toMatchObject({
      id: goalId,
      startingPaise: 0,
      targetDate: null,
      achievedAt: null,
      targetReachedAt: null,
      sortOrder: 0,
      deletedAt: null,
    });
    expect(nextGoalSortOrder(db, seed.userId)).toBe(1);

    const reached = new Date("2026-12-01T08:00:00Z");
    updateGoal(db, goalId, { targetReachedAt: reached });
    expect(listGoals(db, seed.userId)[0].targetReachedAt).toEqual(reached);
  });

  it("rejects invalid goals and entries", async () => {
    const { db, seed, entry } = await withGoal();
    const goal = (overrides: Record<string, unknown>) => () =>
      insertGoal(db, {
        id: newId(),
        name: "Bike",
        icon: "car",
        color: "amber",
        targetPaise: 100,
        countsFrom: "2026-11-14",
        createdBy: seed.userId,
        ...overrides,
      });

    expect(goal({})).not.toThrow();
    expect(goal({ targetDate: "2027-06-30" })).not.toThrow();
    expect(goal({ targetPaise: 0 })).toThrow(/CHECK/);
    expect(goal({ startingPaise: -1 })).toThrow(/CHECK/);
    expect(goal({ targetDate: "30/06/2027" })).toThrow(/CHECK/);
    expect(goal({ countsFrom: "soon" })).toThrow(/CHECK/);

    // Withdrawals and zero overrides are fine; a zero manual entry isn't.
    expect(() => entry({ amountPaise: -500_00 })).not.toThrow();
    expect(() => entry({ kind: "cycle", amountPaise: 0 })).not.toThrow();
    expect(() => entry({ amountPaise: 0 })).toThrow(/CHECK/);
    expect(() => entry({ kind: "bonus" as unknown as "manual" })).toThrow(
      /CHECK/,
    );
    expect(() => entry({ date: "2026-11" })).toThrow(/CHECK/);
    expect(() => entry({ goalId: newId() })).toThrow(/FOREIGN KEY/);
  });

  it("lists entries by date, the latest override for a cycle last", async () => {
    const { db, raw, seed, goalId, entry } = await withGoal();
    const later = entry({ date: "2026-12-01" });
    const first = entry({ kind: "cycle", date: "2026-11-14", amountPaise: 1 });
    const second = entry({ kind: "cycle", date: "2026-11-14", amountPaise: 2 });
    raw
      .prepare(
        "UPDATE goal_entries SET updated_at = updated_at + 1000 WHERE id = ?",
      )
      .run(second);

    expect(listGoalEntries(db, goalId).map((e) => e.id)).toEqual([
      first,
      second,
      later,
    ]);
    expect(listUserGoalEntries(db, seed.userId)).toHaveLength(3);
    expect(getCycleOverride(db, goalId, "2026-11-14")?.kind).toBe("cycle");
    expect(getCycleOverride(db, goalId, "2026-12-14")).toBeUndefined();
  });

  it("soft-deletes a goal with its entries", async () => {
    const { db, seed, goalId, entry } = await withGoal();
    entry();
    entry({ kind: "cycle", date: "2026-11-14" });

    expect(softDeleteGoal(db, goalId)).toBe(true);
    expect(softDeleteGoal(db, goalId)).toBe(false);
    expect(listGoals(db, seed.userId)).toEqual([]);
    expect(listGoalEntries(db, goalId)).toEqual([]);
    expect(listGoalEntries(db, goalId, { includeDeleted: true })).toHaveLength(
      2,
    );
  });
});
