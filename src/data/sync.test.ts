import { SETTING_KEYS } from "@/db/models/settings.models";
import { setSetting } from "@/db/mutations/settings.mutations";
import { listOutbox, listSyncLedgers } from "@/db/queries/sync.queries";
import { fromWire, toWire } from "@/db/wire";
import { addDays, toCalendarDate } from "@/domain/dates";
import type { Db, ExpenseInput, LedgerInput } from "@/types";

import { adoptLocalUser, deleteServerAccount, signInToServer } from "./account";
import { applyRestore, exportBackup, prepareRestore } from "./backup";
import { addCategory, listCategories, updateCategory } from "./categories";
import {
  changeCycleEnd,
  ensureCycles,
  listCycles,
  setCycleBudget,
} from "./cycles";
import {
  getDatabase,
  setAccountServer,
  setBackupCloud,
  setDatabase,
  setSyncServer,
} from "./database";
import {
  addExpense,
  deleteExpense,
  getExpense,
  listExpenses,
  updateExpense,
} from "./expenses";
import {
  createInvite,
  joinLedger,
  leaveLedger,
  previewInvite,
  removeMember,
} from "./invites";
import { addIncome, getIncome, listIncomes, updateIncome } from "./incomes";
import {
  createLedger,
  deleteLedger,
  setActiveLedger,
  updateLedger,
} from "./ledger-edits";
import { listLedgers } from "./ledger-list";
import { getActiveLedger } from "./ledgers";
import { getSession } from "./session";
import { onMemberJoined, shareLedger, syncNow, withSyncPaused } from "./sync";
import { readRemovedIds } from "./synced-ledgers";
import { createTestSyncServer } from "./test-sync-server";
import { coverCycles, setupData } from "./test-utils";

jest.mock("@/lib/sentry", () => ({ reportError: jest.fn() }));
const { reportError } = jest.requireMock<{ reportError: jest.Mock }>(
  "@/lib/sentry",
);

const TODAY = toCalendarDate();
const TRIP: LedgerInput = {
  name: "Goa",
  icon: "plane",
  color: "teal",
  usesCycles: false,
  tracksIncome: true,
  tracksBudget: true,
  startDate: addDays(TODAY, -10),
  endDate: null,
  budgetPaise: 60_000_00,
};
const FLAT: LedgerInput = {
  ...TRIP,
  name: "Flat",
  usesCycles: true,
  endDate: addDays(TODAY, 19),
};

type Server = ReturnType<typeof createTestSyncServer>;
type Phone = Awaited<ReturnType<typeof newPhone>>;

let server: Server;
/** Time passes between syncs and phones, so a later edit has a later `updated_at`. */
const pass = (ms = 1000) => jest.setSystemTime(Date.now() + ms);

/** A phone signed in as `userId`. `use` makes it the one the data layer works on. */
async function newPhone(userId: string) {
  const { db, raw } = await setupData();
  coverCycles(TODAY);
  db.transaction((tx) => adoptLocalUser(tx, userId, userId));
  const api = server.as(userId);
  const phone = {
    db: db as Db,
    raw,
    userId,
    use: () => {
      pass();
      setDatabase(phone.db);
      setSyncServer(api);
    },
    sync: async () => {
      phone.use();
      expect(await syncNow()).toBe(true);
      pass();
    },
  };
  phone.use();
  return phone;
}

const spend = (ledgerId: string, overrides: Partial<ExpenseInput> = {}) =>
  addExpense({
    ledgerId,
    amountPaise: 100_00,
    date: TODAY,
    categoryId: listCategories({ ledgerId })[0].id,
    paymentMethod: "upi",
    ...overrides,
  });
const outbox = () => listOutbox(getDatabase());
const followed = () => listSyncLedgers(getDatabase()).map((l) => l.ledgerId);
const ledgerNames = () => listLedgers(TODAY).map((l) => l.ledger.name);

/** Asha's phone with a shared ledger, and Bina's phone, which has joined and synced it. */
async function sharedLedger(input = TRIP) {
  const asha = await newPhone("asha");
  const ledgerId = createLedger(input, TODAY);
  shareLedger(ledgerId);
  await asha.sync();
  const bina = await newPhone("bina");
  server.addMember(ledgerId, "bina");
  await bina.sync();
  setActiveLedger(ledgerId, TODAY);
  asha.use();
  setActiveLedger(ledgerId, TODAY);
  await asha.sync();
  return { asha, bina, ledgerId };
}

beforeEach(() => {
  // Only the date is fake: what's awaited runs as usual.
  jest.useFakeTimers({
    doNotFake: [
      "nextTick",
      "queueMicrotask",
      "setImmediate",
      "clearImmediate",
      "setTimeout",
      "clearTimeout",
      "setInterval",
      "clearInterval",
      "performance",
    ],
  });
  server = createTestSyncServer();
  reportError.mockClear();
});

afterEach(() => {
  jest.useRealTimers();
  setSyncServer(null);
});

describe("sharing a ledger", () => {
  it("uploads the ledger with everything in it, but nothing deleted or Personal", async () => {
    const asha = await newPhone("asha");
    const personal = getActiveLedger().id;
    spend(personal);
    const ledgerId = createLedger(TRIP, TODAY);
    const kept = spend(ledgerId, { note: "Taxi" });
    const deleted = spend(ledgerId);
    deleteExpense(deleted);
    addIncome({ ledgerId, amountPaise: 5_00, date: TODAY });
    expect(outbox()).toEqual([]);

    shareLedger(ledgerId);
    await asha.sync();

    expect(server.rows("ledgers").map((l) => l.name)).toEqual(["Goa"]);
    expect(server.rows("expenses").map((e) => e.id)).toEqual([kept]);
    expect(server.row("expenses", kept)).toMatchObject({
      note: "Taxi",
      amount_paise: 100_00,
      created_by: "asha",
    });
    expect(server.rows("incomes")).toHaveLength(1);
    expect(server.rows("cycles")).toHaveLength(1);
    expect(server.rows("categories")).toHaveLength(10);
    expect(outbox()).toEqual([]);
  });

  it("is for the owner's own ledgers, signed in, and never Personal", async () => {
    await newPhone("asha");
    expect(() => shareLedger(getActiveLedger().id)).toThrow("Personal");
    const { bina, ledgerId } = await sharedLedger();
    bina.use();
    expect(() => shareLedger(ledgerId)).toThrow("owner");
    await setupData();
    coverCycles(TODAY);
    expect(() => shareLedger(createLedger(TRIP, TODAY))).toThrow("Sign in");
  });

  it("never sends goal pauses, and keeps them when a row comes back", async () => {
    await newPhone("asha");
    const ledger = getActiveLedger();
    const wire = toWire("ledgers", ledger);
    expect(wire).not.toHaveProperty("goal_pauses");
    expect(wire.created_at).toBe(ledger.createdAt.toISOString());
    const back = fromWire("ledgers", {
      ...wire,
      updated_at: "2026-12-31T10:00:00.123456+00:00",
      synced_at: "x",
    });
    expect(back.updatedAt).toEqual(new Date("2026-12-31T10:00:00.123Z"));
    expect(back).not.toHaveProperty("goalPauses");
    expect(Object.keys(back)).toHaveLength(Object.keys(ledger).length - 1);
  });
});

describe("between phones", () => {
  it("gives a new member the whole ledger, with people's names", async () => {
    const { asha, bina, ledgerId } = await sharedLedger();
    asha.use();
    const id = spend(ledgerId, { note: "Taxi" });
    await asha.sync();
    await bina.sync();

    expect(ledgerNames()).toEqual(["Personal", "Goa"]);
    expect(getExpense(id)).toMatchObject({
      note: "Taxi",
      createdBy: "asha",
      category: { name: "Food & Dining" },
    });
    expect(listCycles()).toEqual([]);
    expect(listLedgers(TODAY)[1].period).toMatchObject({
      budgetPaise: 60_000_00,
      endDate: null,
    });
    expect(outbox()).toEqual([]);
  });

  it("carries edits and deletions both ways", async () => {
    const { asha, bina, ledgerId } = await sharedLedger();
    asha.use();
    const hers = spend(ledgerId);
    bina.use();
    const his = spend(ledgerId);
    const gone = spend(ledgerId);
    await bina.sync();
    await asha.sync();
    await bina.sync();
    expect(listExpenses()).toHaveLength(3);

    updateExpense(his, { amountPaise: 70_00 });
    deleteExpense(gone);
    await bina.sync();
    await asha.sync();

    expect(getExpense(his)?.amountPaise).toBe(70_00);
    expect(
      listExpenses()
        .map((e) => e.id)
        .sort(),
    ).toEqual([hers, his].sort());
  });

  it("keeps changes made offline and sends them later", async () => {
    const { asha, bina, ledgerId } = await sharedLedger();
    server.flags.online = false;
    bina.use();
    const id = spend(ledgerId);
    updateExpense(id, { note: "Chai" });
    expect(await syncNow()).toBe(false);
    expect(outbox()).toHaveLength(1);
    expect(reportError).not.toHaveBeenCalled();

    server.flags.online = true;
    await bina.sync();
    expect(outbox()).toEqual([]);
    await asha.sync();
    expect(getExpense(id)?.note).toBe("Chai");
  });

  it("lets the newer change win on both sides", async () => {
    const { asha, bina, ledgerId } = await sharedLedger();
    const phone2 = await newPhone("asha");
    await phone2.sync();
    asha.use();
    updateLedger(ledgerId, { name: "Older" }, TODAY);
    phone2.use();
    updateLedger(ledgerId, { name: "Newer" }, TODAY);
    await phone2.sync();
    await asha.sync();
    await phone2.sync();
    await bina.sync();
    for (const phone of [asha, phone2, bina]) {
      phone.use();
      expect(ledgerNames()).toEqual(["Personal", "Newer"]);
    }
    expect(server.row("ledgers", ledgerId)?.name).toBe("Newer");
  });

  it("pulls page by page and misses nothing", async () => {
    server = createTestSyncServer({ pageSize: 3 });
    const { asha, bina, ledgerId } = await sharedLedger();
    asha.use();
    for (let i = 0; i < 10; i++) spend(ledgerId);
    await asha.sync();
    server.calls.pull = 0;
    await bina.sync();
    expect(listExpenses()).toHaveLength(10);
    expect(server.calls.pull).toBeGreaterThan(3);
  });

  it("does nothing the second time", async () => {
    const { asha, bina, ledgerId } = await sharedLedger();
    asha.use();
    spend(ledgerId);
    await asha.sync();
    await bina.sync();
    setSetting(getDatabase(), SETTING_KEYS.driveBackupUnchanged, "1");
    server.calls.push = 0;
    await bina.sync();
    expect(server.calls.push).toBe(0);
    // No write either, so there's nothing new to back up.
    expect(
      bina.raw
        .prepare("SELECT 1 FROM settings WHERE key = 'drive_backup_unchanged'")
        .all(),
    ).toHaveLength(1);
  });

  it("brings a shared ledger to the owner's second phone", async () => {
    const { ledgerId } = await sharedLedger();
    const second = await newPhone("asha");
    await second.sync();
    expect(followed()).toEqual([ledgerId]);
    expect(ledgerNames()).toEqual(["Personal", "Goa"]);
  });
});

describe("what isn't the user's to change", () => {
  it("goes back to the server's version", async () => {
    const { asha, bina, ledgerId } = await sharedLedger();
    asha.use();
    const id = spend(ledgerId);
    await asha.sync();
    await bina.sync();
    updateExpense(id, { amountPaise: 1 });
    const [category] = listCategories({ ledgerId });
    updateCategory(category.id, { name: "Mine" });
    await bina.sync();
    expect(getExpense(id)?.amountPaise).toBe(100_00);
    expect(listCategories({ ledgerId })[0].name).toBe(category.name);
    expect(outbox()).toEqual([]);
  });

  it("lets a member add a category and use it", async () => {
    const { asha, bina, ledgerId } = await sharedLedger();
    bina.use();
    const categoryId = addCategory({
      ledgerId,
      name: "Chai",
      icon: "cup",
      color: "amber",
    });
    const id = spend(ledgerId, { categoryId });
    await bina.sync();
    await asha.sync();
    expect(getExpense(id)?.category.name).toBe("Chai");
  });

  it("waits while the owner's Plus has lapsed", async () => {
    const { bina, ledgerId } = await sharedLedger();
    bina.use();
    const id = spend(ledgerId);
    server.flags.plus = false;
    await bina.sync();
    expect(getExpense(id)).toBeDefined();
    expect(outbox()).toHaveLength(1);
    server.flags.plus = true;
    await bina.sync();
    expect(outbox()).toEqual([]);
    expect(server.row("expenses", id)).toBeDefined();
  });

  it("reports a row the server can't take, and sends the others", async () => {
    const { bina, ledgerId } = await sharedLedger();
    bina.use();
    const bad = spend(ledgerId);
    const good = spend(ledgerId, {
      categoryId: listCategories({ ledgerId })[1].id,
    });
    const push = server.as("bina").push;
    setSyncServer({
      ...server.as("bina"),
      push: async (changes) =>
        (await push(changes)).map((result, i) =>
          changes[i].row.id === bad
            ? { status: "invalid" as const, message: "bad" }
            : result,
        ),
    });
    expect(await syncNow()).toBe(true);
    expect(outbox().map((item) => item.rowId)).toEqual([bad]);
    expect(server.row("expenses", good)).toBeDefined();
    expect(reportError).toHaveBeenCalledTimes(1);
  });
});

describe("moving an entry to another ledger", () => {
  it("deletes it from the shared one and adds it to the other", async () => {
    const { asha, bina, ledgerId } = await sharedLedger();
    bina.use();
    const expense = spend(ledgerId, { note: "Taxi" });
    const income = addIncome({ ledgerId, amountPaise: 5_00, date: TODAY });
    await bina.sync();
    const personal = listLedgers(TODAY)[0].ledger.id;
    updateExpense(expense, {
      ledgerId: personal,
      categoryId: listCategories({ ledgerId: personal })[0].id,
    });
    updateIncome(income, { ledgerId: personal });
    await bina.sync();

    expect(getExpense(expense)?.deletedAt).not.toBeNull();
    expect(getIncome(income)?.deletedAt).not.toBeNull();
    setActiveLedger(personal, TODAY);
    expect(listExpenses()).toMatchObject([
      { note: "Taxi", ledgerId: personal },
    ]);
    expect(listIncomes()).toHaveLength(1);
    expect(server.row("expenses", expense)?.deleted_at).not.toBeNull();
    expect(server.rows("expenses")).toHaveLength(1);

    await asha.sync();
    expect(listExpenses()).toEqual([]);
  });

  it("keeps the same entry when it goes into the shared one", async () => {
    const { bina, ledgerId } = await sharedLedger();
    bina.use();
    const personal = listLedgers(TODAY)[0].ledger.id;
    const id = spend(personal);
    updateExpense(id, {
      ledgerId,
      categoryId: listCategories({ ledgerId })[0].id,
    });
    await bina.sync();
    expect(server.row("expenses", id)?.ledger_id).toBe(ledgerId);
  });
});

describe("cycles", () => {
  /** Days pass: today is `days` later on every phone. */
  const later = (days: number) => {
    pass(days * 86_400_000);
    return addDays(TODAY, days);
  };
  const ranges = () => listCycles().map((c) => [c.startDate, c.endDate]);

  it("stand in on a member's phone until the owner's arrive", async () => {
    const { asha, bina, ledgerId } = await sharedLedger(FLAT);
    const day = later(25);
    bina.use();
    ensureCycles(day);
    expect(listCycles()).toHaveLength(2);
    const [standIn] = listCycles();
    // The owner's default budget isn't known here.
    expect(standIn.budgetPaise).toBeNull();
    await bina.sync();
    expect(outbox()).toEqual([]);
    expect(server.rows("cycles")).toHaveLength(1);
    expect(listCycles()[0].id).toBe(standIn.id);

    asha.use();
    ensureCycles(day);
    const [real] = listCycles();
    setCycleBudget(real.id, 9_000_00);
    await asha.sync();
    await bina.sync();
    expect(listCycles()).toHaveLength(2);
    expect(listCycles()[0]).toMatchObject({
      id: real.id,
      startDate: standIn.startDate,
      budgetPaise: 9_000_00,
    });
    expect(ledgerId).toBe(getActiveLedger().id);
  });

  it("follow the owner's when the dates turn out different", async () => {
    const { asha, bina } = await sharedLedger(FLAT);
    asha.use();
    // Income came early: today's cycle ended yesterday.
    changeCycleEnd(addDays(TODAY, -1), TODAY);
    const day = later(25);
    bina.use();
    ensureCycles(day);
    await asha.sync();
    ensureCycles(day);
    await asha.sync();
    const expected = ranges();
    await bina.sync();
    expect(ranges()).toEqual(expected);
  });

  it("made on both of the owner's phones become one", async () => {
    const { asha, bina } = await sharedLedger(FLAT);
    const second = await newPhone("asha");
    await second.sync();
    const day = later(25);
    for (const phone of [asha, second]) {
      phone.use();
      ensureCycles(day);
    }
    await asha.sync();
    await second.sync();
    await bina.sync();
    expect(server.rows("cycles")).toHaveLength(2);
    const ids = [asha, bina].map((phone) => {
      phone.use();
      return listCycles().map((c) => c.id);
    });
    expect(ids[0]).toEqual(ids[1]);
    second.use();
    expect(outbox()).toEqual([]);
  });

  it("made from old dates on the owner's other phone give way", async () => {
    const { asha, ledgerId } = await sharedLedger(FLAT);
    const second = await newPhone("asha");
    await second.sync();
    setActiveLedger(ledgerId, TODAY);
    asha.use();
    changeCycleEnd(addDays(TODAY, -1), TODAY);
    await asha.sync();
    const day = later(25);
    second.use();
    ensureCycles(day);
    await second.sync();
    const result = ranges();
    for (let i = 1; i < result.length; i++) {
      expect(result[i][1]).toBe(addDays(result[i - 1][0], -1));
    }
    await asha.sync();
    expect(ranges()).toEqual(result);
  });

  it("push a deleted one before the one that takes its start date", async () => {
    const { asha, ledgerId } = await sharedLedger(FLAT);
    asha.use();
    const [cycle] = listCycles();
    asha.raw
      .prepare("UPDATE cycles SET deleted_at = 1, updated_at = ? WHERE id = ?")
      .run(Date.now(), cycle.id);
    asha.raw
      .prepare(
        `INSERT INTO cycles (id, ledger_id, start_date, end_date, created_at, updated_at)
         VALUES ('again', ?, ?, ?, ?, ?)`,
      )
      .run(ledgerId, cycle.startDate, cycle.endDate, Date.now(), Date.now());
    await asha.sync();
    expect(server.row("cycles", "again")).toBeDefined();
    expect(server.row("cycles", cycle.id)?.deleted_at).not.toBeNull();
    expect(listCycles().map((c) => c.id)).toEqual(["again"]);
  });
});

describe("leaving", () => {
  it("drops a ledger the user was removed from, and shows Personal", async () => {
    const { bina, ledgerId } = await sharedLedger();
    bina.use();
    spend(ledgerId);
    await bina.sync();
    spend(ledgerId);
    server.removeMember(ledgerId, "bina");
    await bina.sync();
    expect(ledgerNames()).toEqual(["Personal"]);
    expect(getActiveLedger().isPersonal).toBe(true);
    expect(followed()).toEqual([]);
    expect(outbox()).toEqual([]);
    expect(
      bina.raw
        .prepare("SELECT count(*) AS n FROM expenses WHERE ledger_id = ?")
        .get(ledgerId),
    ).toEqual({ n: 0 });

    // Invited back: it's all there again.
    server.addMember(ledgerId, "bina");
    await bina.sync();
    expect(ledgerNames()).toEqual(["Personal", "Goa"]);
    setActiveLedger(ledgerId, TODAY);
    expect(listExpenses()).toHaveLength(1);
  });

  it("removes a ledger its owner deleted, everywhere", async () => {
    const { asha, bina, ledgerId } = await sharedLedger();
    asha.use();
    deleteLedger(ledgerId);
    await asha.sync();
    await asha.sync();
    expect(followed()).toEqual([]);
    await bina.sync();
    expect(ledgerNames()).toEqual(["Personal"]);
    expect(getActiveLedger().isPersonal).toBe(true);
    await bina.sync();
    expect(followed()).toEqual([]);
  });
});

describe("accounts", () => {
  const account = (userId: string) => {
    setBackupCloud({ getIdToken: async () => userId } as never);
    setAccountServer({
      signIn: async (token) => token,
      signOut: async () => {},
      deleteAccount: async () => {},
    });
    return { email: `${userId}@example.com`, name: userId, photo: null };
  };

  it("does nothing while signed out, but notes the changes", async () => {
    const { bina, ledgerId } = await sharedLedger();
    bina.use();
    bina.raw.exec("DELETE FROM settings WHERE key = 'account_user_id'");
    spend(ledgerId);
    server.calls.pull = 0;
    await bina.sync();
    expect(server.calls).toMatchObject({ pull: 0 });
    expect(outbox()).toHaveLength(1);
  });

  it("does nothing when the server has another session", async () => {
    const { bina } = await sharedLedger();
    bina.use();
    server.calls.pull = 0;
    setSyncServer({ ...server.as("bina"), getUserId: async () => null });
    expect(await syncNow()).toBe(true);
    expect(server.calls.pull).toBe(0);
  });

  it("takes shared ledgers off the phone when another account signs in", async () => {
    const { bina } = await sharedLedger();
    bina.use();
    await signInToServer(account("chad"));
    expect(ledgerNames()).toEqual(["Personal"]);
    expect(getSession(getDatabase()).userId).toBe("chad");
    expect(getActiveLedger()).toMatchObject({
      isPersonal: true,
      ownerId: "chad",
    });
    expect(followed()).toEqual([]);
  });

  it("keeps them when the same account signs in again", async () => {
    const { bina, ledgerId } = await sharedLedger();
    bina.use();
    await signInToServer(account("bina"));
    expect(followed()).toEqual([ledgerId]);
  });

  it("keeps the user's own ledgers after deleting the account, no longer shared", async () => {
    const { asha, bina, ledgerId } = await sharedLedger();
    bina.use();
    spend(ledgerId);
    await bina.sync();
    await asha.sync();
    account("asha");
    await deleteServerAccount();
    expect(ledgerNames()).toEqual(["Personal", "Goa"]);
    expect(listExpenses()).toHaveLength(1);
    expect(followed()).toEqual([]);
    spend(ledgerId);
    expect(outbox()).toEqual([]);

    bina.use();
    account("bina");
    await deleteServerAccount();
    expect(ledgerNames()).toEqual(["Personal"]);
  });

  it("applies nothing that arrives after the ledger left the phone", async () => {
    const { bina } = await sharedLedger();
    bina.use();
    const api = server.as("bina");
    setSyncServer({
      ...api,
      pull: async (id, since) => {
        const page = await api.pull(id, since);
        await signInToServer(account("chad"));
        return page;
      },
    });
    await syncNow();
    expect(ledgerNames()).toEqual(["Personal"]);
    expect(followed()).toEqual([]);
  });

  it("pauses", async () => {
    const { bina } = await sharedLedger();
    bina.use();
    server.calls.pull = 0;
    await withSyncPaused(async () => {
      await syncNow();
      expect(server.calls.pull).toBe(0);
    });
    await syncNow();
    expect(server.calls.pull).toBe(1);
  });
});

describe("restoring a backup", () => {
  /** Restores onto the phone the data layer is on, and syncs what comes out. */
  async function restore(phone: Phone, file: string) {
    phone.use();
    applyRestore(await prepareRestore(file));
    phone.db = getDatabase();
    await phone.sync();
  }

  it("brings back what the server never got, and everyone's own entries", async () => {
    const { asha, bina, ledgerId } = await sharedLedger();
    asha.use();
    const hers = spend(ledgerId);
    await asha.sync();
    bina.use();
    const unsent = spend(ledgerId);
    const file = exportBackup(TODAY);

    const fresh = await newPhone("bina");
    await fresh.sync();
    const later = spend(ledgerId);
    await restore(fresh, file);

    setActiveLedger(ledgerId, TODAY);
    expect(
      listExpenses()
        .map((e) => [e.id, e.createdBy])
        .sort(),
    ).toEqual(
      [
        [hers, "asha"],
        [unsent, "bina"],
        [later, "bina"],
      ].sort(),
    );
    expect(server.rows("expenses")).toHaveLength(3);
    expect(outbox()).toEqual([]);
  });

  it("doesn't undo what changed on the server since", async () => {
    const { asha, bina, ledgerId } = await sharedLedger();
    asha.use();
    const id = spend(ledgerId);
    await asha.sync();
    await bina.sync();
    const file = exportBackup(TODAY);
    asha.use();
    updateExpense(id, { amountPaise: 1_00 });
    updateLedger(ledgerId, { name: "Goa 2" }, TODAY);
    await asha.sync();

    const fresh = await newPhone("bina");
    await restore(fresh, file);
    expect(ledgerNames()).toEqual(["Personal", "Goa 2"]);
    expect(getExpense(id)).toMatchObject({
      amountPaise: 1_00,
      createdBy: "asha",
    });
    expect(server.row("expenses", id)?.amount_paise).toBe(1_00);
  });

  it("drops a ledger the user was removed from since", async () => {
    const { bina, ledgerId } = await sharedLedger();
    bina.use();
    const file = exportBackup(TODAY);
    server.removeMember(ledgerId, "bina");
    await bina.sync();
    await restore(bina, file);
    expect(ledgerNames()).toEqual(["Personal"]);
    expect(followed()).toEqual([]);
  });

  it("keeps the account's id on a ledger shared after a backup from before signing in", async () => {
    const local = await setupData();
    coverCycles(TODAY);
    const ledgerId = createLedger(TRIP, TODAY);
    const file = exportBackup(TODAY);
    local.db.transaction((tx) => adoptLocalUser(tx, "asha", "asha"));
    setSyncServer(server.as("asha"));
    shareLedger(ledgerId);
    const id = spend(ledgerId);
    await syncNow();

    applyRestore(await prepareRestore(file));
    expect(getExpense(id)?.createdBy).toBe("asha");
    expect(followed()).toEqual([ledgerId]);
    expect(await syncNow()).toBe(true);
    expect(outbox()).toEqual([]);
    expect(server.rows("expenses")).toHaveLength(1);
  });
});

describe("invites", () => {
  const people = (ledgerId: string) =>
    listLedgers(TODAY)
      .find((l) => l.ledger.id === ledgerId)
      ?.members.map((m) => m.name);

  it("shares a ledger, invites someone, and tells the owner they joined", async () => {
    const asha = await newPhone("asha");
    const ledgerId = createLedger(TRIP, TODAY);
    const invite = await createInvite(ledgerId);
    expect(invite.spotsLeft).toBe(5);
    expect(followed()).toEqual([ledgerId]);
    spend(ledgerId);
    await asha.sync();

    const bina = await newPhone("bina");
    expect(await previewInvite(invite.code)).toMatchObject({
      name: "Goa",
      ownerName: "asha",
      initials: ["A"],
      joined: false,
    });
    expect(ledgerNames()).toEqual(["Personal"]);
    expect(await joinLedger(invite.code)).toEqual({ ledgerId, arrived: true });
    setActiveLedger(ledgerId, TODAY);
    expect(listExpenses()).toHaveLength(1);
    expect(people(ledgerId)).toEqual(["asha", "bina"]);
    expect(await previewInvite(invite.code)).toMatchObject({ joined: true });

    const joined = jest.fn();
    const stop = onMemberJoined(joined);
    await bina.sync();
    expect(joined).not.toHaveBeenCalled();
    await asha.sync();
    await asha.sync();
    expect(joined.mock.calls).toEqual([
      [{ ledgerId, ledger: "Goa", person: "bina" }],
    ]);
    stop();
    expect(listLedgers(TODAY)[1]).toMatchObject({
      isOwner: true,
      members: [
        { userId: "asha", isYou: true, isOwner: true },
        { userId: "bina", isYou: false, isOwner: false },
      ],
    });
  });

  it("says nobody joined when another phone of the owner catches up", async () => {
    await sharedLedger();
    const joined = jest.fn();
    const stop = onMemberJoined(joined);
    const second = await newPhone("asha");
    await second.sync();
    expect(ledgerNames()).toEqual(["Personal", "Goa"]);
    expect(joined).not.toHaveBeenCalled();
    stop();
  });

  it("removes someone, whatever this phone's clock says", async () => {
    const { asha, bina, ledgerId } = await sharedLedger();
    asha.use();
    // They joined "in the future": the test server's clock is ahead.
    removeMember(ledgerId, "bina");
    expect(people(ledgerId)).toEqual(["asha"]);
    await asha.sync();
    await asha.sync();
    expect(people(ledgerId)).toEqual(["asha"]);
    await bina.sync();
    expect(ledgerNames()).toEqual(["Personal"]);
    expect(readRemovedIds(getDatabase())).toEqual([ledgerId]);
  });

  it("lets only the owner remove people, and never the owner", async () => {
    const { asha, bina, ledgerId } = await sharedLedger();
    bina.use();
    expect(() => removeMember(ledgerId, "asha")).toThrow("owner");
    asha.use();
    expect(() => removeMember(ledgerId, "asha")).toThrow("owner");
    expect(() => removeMember(ledgerId, "chad")).toThrow("not found");
  });

  it("leaves: sends what's pending, and doesn't call it a removal", async () => {
    const { asha, bina, ledgerId } = await sharedLedger();
    const { code } = await createInvite(ledgerId);
    bina.use();
    const id = spend(ledgerId);
    await leaveLedger(ledgerId);
    expect(ledgerNames()).toEqual(["Personal"]);
    expect(getActiveLedger().isPersonal).toBe(true);
    expect(followed()).toEqual([]);
    expect(outbox()).toEqual([]);
    await bina.sync();
    expect(readRemovedIds(getDatabase())).toEqual([]);

    await asha.sync();
    expect(getExpense(id)).toBeDefined();
    expect(people(ledgerId)).toEqual(["asha"]);

    bina.use();
    expect(await joinLedger(code)).toMatchObject({ arrived: true });
    expect(ledgerNames()).toEqual(["Personal", "Goa"]);
    expect(people(ledgerId)).toEqual(["asha", "bina"]);
  });

  it("changes nothing when leaving fails", async () => {
    const { bina, ledgerId } = await sharedLedger();
    bina.use();
    server.flags.online = false;
    await expect(leaveLedger(ledgerId)).rejects.toMatchObject({
      problem: "offline",
    });
    expect(ledgerNames()).toEqual(["Personal", "Goa"]);
  });

  it("says why it can't", async () => {
    const asha = await newPhone("asha");
    const ledgerId = createLedger(TRIP, TODAY);
    server.flags.online = false;
    await expect(createInvite(ledgerId)).rejects.toMatchObject({
      problem: "offline",
    });
    server.flags.online = true;
    const { code } = await createInvite(ledgerId);
    await expect(joinLedger("CODE9")).rejects.toMatchObject({
      problem: "invalid",
    });
    for (const person of ["c", "d", "e", "f", "g"]) {
      server.as(person);
      server.addMember(ledgerId, person);
    }
    await expect(createInvite(ledgerId)).rejects.toMatchObject({
      problem: "full",
    });
    await newPhone("bina");
    await expect(joinLedger(code)).rejects.toMatchObject({ problem: "full" });

    asha.use();
    asha.raw.exec("DELETE FROM settings WHERE key = 'account_user_id'");
    await expect(createInvite(ledgerId)).rejects.toMatchObject({
      problem: "signed_out",
    });
  });
});
