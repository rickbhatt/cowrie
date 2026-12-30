import { act, renderHook } from "@testing-library/react-native";

import { listGoalEntries } from "@/db/queries/goals.queries";
import type { GoalFields } from "@/types";

import { listCategories } from "./categories";
import { getDatabase } from "./database";
import { NotFoundError } from "./errors";
import { addExpense } from "./expenses";
import {
  addGoal,
  addGoalEntry,
  clearGoalCycleAmount,
  deleteGoal,
  deleteGoals,
  deleteGoalEntry,
  getGoal,
  getGoals,
  getPinnedGoal,
  markGoalAchieved,
  markGoalsTargetReached,
  pinGoal,
  reorderGoals,
  setGoalCycleAmount,
  unmarkGoalAchieved,
  unpinGoal,
  updateGoal,
  updateGoalEntry,
  useGoal,
  useGoals,
  useNewlyReachedGoals,
  usePinnedGoal,
} from "./goals";
import { addIncome } from "./incomes";
import { setLedgerSwitches } from "./ledger-switches";
import { getActiveLedger } from "./ledgers";
import { getSession } from "./session";
import { activateOtherLedger, coverCycles, setupData } from "./test-utils";

const TODAY = "2026-11-16";
const AUG = "2026-08-25";
const SEP = "2026-09-25";
const OCT = "2026-10-25"; // the running cycle

let food: string;

/**
 * Monthly cycles from the 25th: 25 Aug – 24 Sep saved ₹30,000, 25 Sep – 24 Oct overspent
 * by ₹10,000 (adds ₹0 to goals), 25 Oct – 24 Nov is running.
 */
async function setup() {
  const data = await setupData();
  data.raw.exec("UPDATE ledgers SET cycle_start_day = 25");
  coverCycles("2026-09-01");
  coverCycles(TODAY);
  [food] = listCategories().map((c) => c.id);
  addIncome({ amountPaise: 50_000_00, date: AUG });
  spend(20_000_00, "2026-09-01");
  addIncome({ amountPaise: 50_000_00, date: SEP });
  spend(60_000_00, "2026-10-01");
  return data;
}

function spend(amountPaise: number, date: string) {
  return addExpense({
    amountPaise,
    date,
    categoryId: food,
    paymentMethod: "upi",
  });
}

const fields = (overrides: Partial<GoalFields> = {}): GoalFields => ({
  name: "Goa trip",
  icon: "plane",
  color: "teal",
  targetPaise: 1_00_000_00,
  ...overrides,
});

const view = (id: string) => getGoal(id, TODAY)!;
const saved = (id: string) => view(id).progress.savedPaise;

describe("addGoal", () => {
  it("counts from today's cycle by default, at the end of the list", async () => {
    await setup();
    const first = addGoal(fields({ name: "  Goa trip " }), TODAY);
    const second = addGoal(fields({ name: "Phone" }), TODAY);
    expect(view(first)).toMatchObject({
      goal: {
        name: "Goa trip",
        countsFrom: OCT,
        startingPaise: 0,
        targetDate: null,
        achievedAt: null,
        sortOrder: 0,
      },
      achievedOn: null,
      isPinned: false,
      deposits: [],
    });
    expect(view(second).goal.sortOrder).toBe(1);
    // The running cycle hasn't finished, so nothing counts yet.
    expect(view(first).progress).toMatchObject({
      savedPaise: 0,
      counted: [],
      remainingPaise: 1_00_000_00,
    });
  });

  it("counts earlier finished cycles, overspent ones as 0, plus the starting amount", async () => {
    await setup();
    const id = addGoal(
      fields({ countsFrom: AUG, startingPaise: 5_000_00 }),
      TODAY,
    );
    const { progress } = view(id);
    expect(
      progress.counted.map((c) => [c.cycle.startDate, c.amountPaise]),
    ).toEqual([
      [AUG, 30_000_00],
      [SEP, 0],
    ]);
    expect(progress.savedPaise).toBe(35_000_00);
  });

  it("rejects bad fields and writes nothing", async () => {
    await setup();
    const bad: Partial<GoalFields>[] = [
      { name: "  " },
      { icon: "rocket" as never },
      { color: "beige" as never },
      { targetPaise: 0 },
      { targetPaise: 10.5 },
      { startingPaise: -1 },
      { targetDate: "2027-13-01" },
      { countsFrom: "soon" },
    ];
    for (const change of bad) {
      expect(() => addGoal(fields(change), TODAY)).toThrow(RangeError);
    }
    expect(getGoals(TODAY)).toEqual([]);
  });
});

describe("running cycle", () => {
  it("shows what the running cycle saved so far while it will count", async () => {
    await setup();
    addIncome({ amountPaise: 40_000_00, date: OCT });
    spend(15_000_00, "2026-11-01");
    const id = addGoal(fields(), TODAY);
    expect(view(id).running).toMatchObject({
      cycle: { startDate: OCT, incomePaise: 40_000_00, spentPaise: 15_000_00 },
      savedSoFarPaise: 25_000_00,
    });
    // Overspent so far: 0, as a finished cycle would count.
    spend(30_000_00, "2026-11-02");
    expect(view(id).running?.savedSoFarPaise).toBe(0);
  });

  it("is null once the goal is achieved or before its first cycle", async () => {
    await setup();
    const later = addGoal(fields({ countsFrom: "2026-11-25" }), TODAY);
    expect(view(later).running).toBeNull();
    const id = addGoal(fields(), TODAY);
    markGoalAchieved(id);
    expect(view(id).running).toBeNull();
  });
});

describe("updateGoal and deleteGoal", () => {
  it("edits a goal's fields", async () => {
    await setup();
    const id = addGoal(fields(), TODAY);
    updateGoal(id, {
      name: " Goa ",
      targetPaise: 40_000_00,
      targetDate: "2027-06-30",
      countsFrom: AUG,
    });
    expect(view(id).goal).toMatchObject({
      name: "Goa",
      targetPaise: 40_000_00,
      targetDate: "2027-06-30",
      countsFrom: AUG,
    });
    updateGoal(id, { targetDate: null });
    expect(view(id).goal.targetDate).toBeNull();
    expect(() => updateGoal(id, { name: "" })).toThrow(RangeError);
    expect(() => updateGoal("nope", { name: "X" })).toThrow(NotFoundError);
  });

  it("soft-deletes a goal with its entries; it can't be changed afterwards", async () => {
    await setup();
    const id = addGoal(fields(), TODAY);
    addGoalEntry(id, { amountPaise: 1_000_00, date: TODAY });
    deleteGoal(id);
    expect(getGoal(id, TODAY)).toBeUndefined();
    expect(getGoals(TODAY)).toEqual([]);
    expect(listGoalEntries(getDatabase(), id)).toEqual([]);
    expect(() => deleteGoal(id)).toThrow(NotFoundError);
    expect(() => updateGoal(id, { name: "X" })).toThrow(NotFoundError);
    expect(() => addGoalEntry(id, { amountPaise: 100, date: TODAY })).toThrow(
      NotFoundError,
    );
  });
});

describe("deleteGoals", () => {
  it("soft-deletes several goals with their entries; others stay", async () => {
    await setup();
    const [a, b, c] = ["A", "B", "C"].map((name) =>
      addGoal(fields({ name }), TODAY),
    );
    addGoalEntry(a, { amountPaise: 1_000_00, date: TODAY });
    addGoalEntry(b, { amountPaise: 2_000_00, date: TODAY });
    deleteGoals([a, b]);
    expect(getGoals(TODAY).map((g) => g.goal.id)).toEqual([c]);
    expect(listGoalEntries(getDatabase(), a)).toEqual([]);
    expect(listGoalEntries(getDatabase(), b)).toEqual([]);
    deleteGoals([]);
    expect(getGoals(TODAY)).toHaveLength(1);
  });

  it("deletes none when any id isn't a live goal", async () => {
    await setup();
    const a = addGoal(fields(), TODAY);
    expect(() => deleteGoals([a, "nope"])).toThrow(NotFoundError);
    expect(getGoal(a, TODAY)).toBeDefined();
  });
});

describe("reorderGoals", () => {
  it("saves the new order; goals left out follow", async () => {
    await setup();
    const [a, b, c] = ["A", "B", "C"].map((name) =>
      addGoal(fields({ name }), TODAY),
    );
    reorderGoals([c, a]);
    expect(getGoals(TODAY).map((g) => g.goal.name)).toEqual(["C", "A", "B"]);
    expect(() => reorderGoals([b, "nope"])).toThrow(NotFoundError);
  });
});

describe("cycle amounts", () => {
  it("overrides one cycle for one goal only, keeping one override per cycle", async () => {
    await setup();
    const goa = addGoal(fields({ countsFrom: AUG }), TODAY);
    const phone = addGoal(fields({ countsFrom: AUG }), TODAY);

    setGoalCycleAmount(goa, SEP, 0);
    setGoalCycleAmount(goa, SEP, 2_000_00);
    const sep = view(goa).progress.counted[1];
    expect(sep).toMatchObject({
      livePaise: 0,
      amountPaise: 2_000_00,
      overridden: true,
    });
    expect(saved(goa)).toBe(32_000_00);
    expect(saved(phone)).toBe(30_000_00);
    expect(
      listGoalEntries(getDatabase(), goa).filter((e) => e.kind === "cycle"),
    ).toHaveLength(1);

    clearGoalCycleAmount(goa, SEP);
    expect(saved(goa)).toBe(30_000_00);
    expect(view(goa).progress.counted[1].overridden).toBe(false);
    clearGoalCycleAmount(goa, SEP); // nothing to clear
  });

  it("allows a negative amount and needs a cycle that starts on that date", async () => {
    await setup();
    const id = addGoal(fields({ countsFrom: AUG }), TODAY);
    setGoalCycleAmount(id, AUG, -1_00);
    expect(view(id).progress.counted[0].amountPaise).toBe(-1_00);
    expect(() => setGoalCycleAmount(id, "2026-08-26", 100)).toThrow(
      NotFoundError,
    );
    expect(() => setGoalCycleAmount(id, AUG, 1.5)).toThrow(RangeError);
    expect(() => setGoalCycleAmount("nope", AUG, 100)).toThrow(NotFoundError);
  });
});

describe("deposits and withdrawals", () => {
  it("adds, edits and deletes manual entries", async () => {
    await setup();
    const id = addGoal(fields(), TODAY);
    const deposit = addGoalEntry(id, {
      amountPaise: 8_000_00,
      date: "2026-11-01",
      note: "  Bonus ",
    });
    const withdrawal = addGoalEntry(id, {
      amountPaise: -3_000_00,
      date: TODAY,
    });
    expect(view(id).deposits.map((e) => [e.amountPaise, e.note])).toEqual([
      [8_000_00, "Bonus"],
      [-3_000_00, null],
    ]);
    expect(view(id).progress.manualPaise).toBe(5_000_00);

    updateGoalEntry(deposit, { amountPaise: 9_000_00, note: " " });
    expect(view(id).deposits[0]).toMatchObject({
      amountPaise: 9_000_00,
      note: null,
    });
    deleteGoalEntry(withdrawal);
    expect(saved(id)).toBe(9_000_00);
    expect(() => deleteGoalEntry(withdrawal)).toThrow(NotFoundError);
  });

  it("rejects ₹0 and fractions, and leaves cycle overrides alone", async () => {
    await setup();
    const id = addGoal(fields({ countsFrom: AUG }), TODAY);
    expect(() => addGoalEntry(id, { amountPaise: 0, date: TODAY })).toThrow(
      RangeError,
    );
    expect(() => addGoalEntry(id, { amountPaise: 0.5, date: TODAY })).toThrow(
      RangeError,
    );
    const entry = addGoalEntry(id, { amountPaise: 100, date: TODAY });
    expect(() => updateGoalEntry(entry, { amountPaise: 0 })).toThrow(
      RangeError,
    );

    setGoalCycleAmount(id, AUG, 500);
    const override = listGoalEntries(getDatabase(), id).find(
      (e) => e.kind === "cycle",
    )!;
    expect(() => updateGoalEntry(override.id, { amountPaise: 1 })).toThrow(
      NotFoundError,
    );
    expect(() => deleteGoalEntry(override.id)).toThrow(NotFoundError);
  });
});

describe("markGoalAchieved", () => {
  it("stops counting cycles that finish from that day, keeping the first day", async () => {
    await setup();
    const id = addGoal(fields({ countsFrom: AUG }), TODAY);
    markGoalAchieved(id, new Date(2026, 9, 1, 12)); // 1 Oct: only Aug's cycle had finished
    expect(view(id).achievedOn).toBe("2026-10-01");
    expect(saved(id)).toBe(30_000_00);
    expect(view(id).finish).toEqual({ kind: "achieved" });

    markGoalAchieved(id, new Date(2026, 10, 10, 12));
    expect(view(id).achievedOn).toBe("2026-10-01");
  });

  it("can be undone: the goal counts every cycle again and can be pinned", async () => {
    await setup();
    const id = addGoal(fields({ countsFrom: AUG }), TODAY);
    pinGoal(id);
    markGoalAchieved(id, new Date(2026, 9, 1, 12));
    unmarkGoalAchieved(id);
    expect(view(id)).toMatchObject({
      goal: { achievedAt: null },
      achievedOn: null,
      isPinned: false,
    });
    // Sep's cycle counts again (overspent, so it adds ₹0).
    expect(view(id).progress.counted).toHaveLength(2);
    expect(saved(id)).toBe(30_000_00);
    expect(view(id).finish?.kind).not.toBe("achieved");
    pinGoal(id);
    expect(getPinnedGoal(TODAY)?.goal.id).toBe(id);

    unmarkGoalAchieved(id); // not achieved: nothing changes
    expect(view(id).goal.achievedAt).toBeNull();
    deleteGoal(id);
    expect(() => unmarkGoalAchieved(id)).toThrow(NotFoundError);
  });

  it("closes the goal: nothing changes until it's reopened, but it can be deleted", async () => {
    await setup();
    const id = addGoal(fields({ countsFrom: AUG }), TODAY);
    const deposit = addGoalEntry(id, { amountPaise: 5_000_00, date: TODAY });
    setGoalCycleAmount(id, SEP, 1_000_00);
    markGoalAchieved(id);
    const before = view(id);

    expect(() => updateGoal(id, { name: "Bali" })).toThrow(RangeError);
    expect(() =>
      addGoalEntry(id, { amountPaise: 1_000_00, date: TODAY }),
    ).toThrow(RangeError);
    expect(() =>
      addGoalEntry(id, { amountPaise: -1_000_00, date: TODAY }),
    ).toThrow(RangeError);
    expect(() => updateGoalEntry(deposit, { amountPaise: 1_00 })).toThrow(
      RangeError,
    );
    expect(() => deleteGoalEntry(deposit)).toThrow(RangeError);
    expect(() => setGoalCycleAmount(id, SEP, 0)).toThrow(RangeError);
    expect(() => clearGoalCycleAmount(id, SEP)).toThrow(RangeError);
    expect(view(id)).toEqual(before);

    // Reopened, it changes again, keeping what it had saved.
    unmarkGoalAchieved(id);
    expect(saved(id)).toBe(before.progress.savedPaise);
    addGoalEntry(id, { amountPaise: -1_000_00, date: TODAY });
    expect(saved(id)).toBe(before.progress.savedPaise - 1_000_00);

    markGoalAchieved(id);
    deleteGoal(id);
    expect(getGoal(id, TODAY)).toBeUndefined();
  });
});

describe("pinned goal", () => {
  it("pins one goal; pinning another replaces it", async () => {
    await setup();
    const goa = addGoal(fields(), TODAY);
    const phone = addGoal(fields({ name: "Phone" }), TODAY);
    expect(getPinnedGoal(TODAY)).toBeUndefined();

    pinGoal(goa);
    expect(getPinnedGoal(TODAY)?.goal.id).toBe(goa);
    pinGoal(phone);
    expect(getPinnedGoal(TODAY)?.goal.id).toBe(phone);
    expect(getGoals(TODAY).map((g) => g.isPinned)).toEqual([false, true]);

    unpinGoal();
    expect(getPinnedGoal(TODAY)).toBeUndefined();
    expect(() => pinGoal("nope")).toThrow(NotFoundError);
  });

  it("unpins a goal when it's deleted or achieved; achieved goals can't be pinned", async () => {
    await setup();
    const goa = addGoal(fields(), TODAY);
    const phone = addGoal(fields({ name: "Phone" }), TODAY);
    pinGoal(goa);
    deleteGoal(phone); // not the pinned one
    expect(getPinnedGoal(TODAY)?.goal.id).toBe(goa);
    deleteGoal(goa);
    expect(getPinnedGoal(TODAY)).toBeUndefined();

    const car = addGoal(fields({ name: "Car" }), TODAY);
    pinGoal(car);
    markGoalAchieved(car);
    expect(getPinnedGoal(TODAY)).toBeUndefined();
    expect(() => pinGoal(car)).toThrow(RangeError);
  });
});

describe("goals belong to the user, not a ledger", () => {
  it("show the same in any ledger, filled only by the Personal ledger's cycles", async () => {
    const { raw } = await setup();
    const id = addGoal(fields({ countsFrom: AUG }), TODAY);
    pinGoal(id);

    // Another ledger with a finished cycle that saved ₹9,00,000, now active.
    const other = activateOtherLedger(raw);
    raw
      .prepare(
        `INSERT INTO cycles (id, ledger_id, start_date, end_date, created_at, updated_at)
         VALUES ('c-other', ?, '2026-09-01', '2026-09-30', 0, 0)`,
      )
      .run(other);
    raw
      .prepare(
        `INSERT INTO incomes (id, ledger_id, amount_paise, date, created_by, created_at, updated_at)
         VALUES ('i-other', ?, 900000000, '2026-09-01', ?, 0, 0)`,
      )
      .run(other, getSession(getDatabase()).userId);
    expect(getActiveLedger().id).toBe(other);

    expect(getGoals(TODAY).map((g) => g.goal.id)).toEqual([id]);
    expect(getPinnedGoal(TODAY)?.goal.id).toBe(id);
    expect(
      view(id).progress.counted.map((c) => [c.cycle.startDate, c.amountPaise]),
    ).toEqual([
      [AUG, 30_000_00],
      [SEP, 0],
    ]);
    expect(view(id).pace).toEqual({ cycleCount: 2, averagePaise: 15_000_00 });

    // New goals count from the Personal ledger's running cycle.
    expect(view(addGoal(fields({ name: "Bike" }), TODAY)).goal.countsFrom).toBe(
      OCT,
    );
    // Cycle amounts name Personal cycles only.
    setGoalCycleAmount(id, SEP, 1_000_00);
    expect(saved(id)).toBe(31_000_00);
    expect(() => setGoalCycleAmount(id, "2026-09-01", 1_00)).toThrow(
      NotFoundError,
    );
  });

  it("hides another user's goals", async () => {
    const { raw } = await setup();
    raw.exec(
      `INSERT INTO users (id, name, created_at, updated_at) VALUES ('u2', 'Asha', 0, 0);
       INSERT INTO goals (id, name, icon, color, target_paise, counts_from, sort_order, created_by, created_at, updated_at)
       VALUES ('g2', 'Her goal', 'plane', 'teal', 100, '${OCT}', 0, 'u2', 0, 0);`,
    );
    const mine = addGoal(fields(), TODAY);

    expect(getGoals(TODAY).map((g) => g.goal.id)).toEqual([mine]);
    expect(view(mine).goal.sortOrder).toBe(0);
    expect(getGoal("g2", TODAY)).toBeUndefined();
    expect(() => pinGoal("g2")).toThrow(NotFoundError);
    expect(() => reorderGoals(["g2", mine])).toThrow(NotFoundError);
    expect(() => deleteGoal("g2")).toThrow(NotFoundError);
  });
});

describe("Personal ledger switches", () => {
  it.each(["usesCycles", "tracksIncome"] as const)(
    "keeps what was counted while %s is off, and never counts cycles that finish then",
    async (name) => {
      await setup();
      const personal = getActiveLedger().id;
      const id = addGoal(
        fields({
          countsFrom: AUG,
          startingPaise: 5_000_00,
          targetDate: "2027-06-30",
        }),
        TODAY,
      );
      pinGoal(id);
      addIncome({ amountPaise: 9_000_00, date: OCT });
      expect(saved(id)).toBe(35_000_00);

      setLedgerSwitches(personal, { [name]: false }, TODAY);
      expect(getPinnedGoal(TODAY)?.goal.id).toBe(id);
      expect(view(id)).toMatchObject({
        progress: { savedPaise: 35_000_00 },
        running: null,
        pace: null,
        plan: null,
        finish: null,
        track: null,
      });
      expect(view(id).progress.counted).toHaveLength(2);
      addGoalEntry(id, { amountPaise: 3_000_00, date: TODAY });
      addGoalEntry(id, { amountPaise: -1_000_00, date: TODAY });
      expect(saved(id)).toBe(37_000_00);

      // The running cycle finishes on 24 Nov, while it's off.
      const later = "2026-12-01";
      coverCycles(later);
      expect(getGoal(id, later)?.progress.savedPaise).toBe(37_000_00);

      setLedgerSwitches(personal, { [name]: true }, later);
      expect(getGoal(id, later)?.progress.savedPaise).toBe(37_000_00);
      expect(getGoal(id, later)?.running?.cycle.startDate).toBe("2026-11-25");

      // The one running when it came back on counts once it finishes.
      addIncome({ amountPaise: 4_000_00, date: "2026-12-02" });
      coverCycles("2026-12-25");
      expect(getGoal(id, "2026-12-25")?.progress.savedPaise).toBe(41_000_00);
    },
  );

  it("changes nothing when it's off and on again within a cycle", async () => {
    await setup();
    const personal = getActiveLedger().id;
    const id = addGoal(fields({ countsFrom: AUG }), TODAY);
    addIncome({ amountPaise: 9_000_00, date: OCT });
    setLedgerSwitches(personal, { tracksIncome: false }, "2026-11-10");
    setLedgerSwitches(personal, { tracksIncome: true }, TODAY);
    coverCycles("2026-11-25");
    expect(getGoal(id, "2026-11-25")?.progress.savedPaise).toBe(39_000_00);
  });

  it("ignores Budget, and any other ledger's switches", async () => {
    const { raw } = await setup();
    const personal = getActiveLedger().id;
    const id = addGoal(fields({ countsFrom: AUG }), TODAY);
    setLedgerSwitches(personal, { tracksBudget: false }, AUG);
    const other = activateOtherLedger(raw);
    setLedgerSwitches(other, { usesCycles: false, tracksIncome: false }, AUG);
    expect(getActiveLedger()).toMatchObject({
      usesCycles: false,
      tracksIncome: false,
      tracksBudget: true,
      goalPauses: [],
    });
    expect(saved(id)).toBe(30_000_00);
    expect(view(id).pace).not.toBeNull();
    expect(() => setLedgerSwitches("nope", {}, TODAY)).toThrow(NotFoundError);
  });
});

describe("projections", () => {
  it("uses the ledger-wide pace and the target date", async () => {
    await setup();
    const id = addGoal(
      fields({ targetPaise: 40_000_00, targetDate: "2027-02-24" }),
      TODAY,
    );
    const goal = view(id);
    // (₹30,000 + ₹0 for the overspent cycle) ÷ 2 cycles.
    expect(goal.pace).toEqual({ cycleCount: 2, averagePaise: 15_000_00 });
    // Oct, Nov, Dec and Jan cycles end by 24 Feb.
    expect(goal.plan).toEqual({
      kind: "per-cycle",
      perCyclePaise: 10_000_00,
      cyclesLeft: 4,
    });
    // ₹40,000 at ₹15,000 a cycle: Oct, Nov and Dec.
    expect(goal.finish).toEqual({
      kind: "cycles",
      cyclesNeeded: 3,
      finishDate: "2027-01-24",
    });
    expect(goal.track).toBe("on-track");

    updateGoal(id, { targetDate: null });
    expect(view(id)).toMatchObject({ plan: null, track: null });
  });
});

describe("target reached", () => {
  const target = (id: string) => view(id).goal.targetReachedAt;

  it("a goal created at or past its target is already marked, one under it isn't", async () => {
    await setup();
    const rich = addGoal(fields({ startingPaise: 1_00_000_00 }), TODAY);
    const byCycles = addGoal(
      fields({ countsFrom: AUG, targetPaise: 30_000_00 }),
      TODAY,
    );
    const under = addGoal(fields({ countsFrom: AUG }), TODAY);
    expect(target(rich)).toBeInstanceOf(Date);
    expect(target(byCycles)).toBeInstanceOf(Date);
    expect(target(under)).toBeNull();
  });

  it("marks each live goal once, keeping the first time", async () => {
    await setup();
    const id = addGoal(fields(), TODAY);
    const first = new Date(2026, 10, 1, 12);
    markGoalsTargetReached([id], first);
    markGoalsTargetReached([id], new Date(2026, 10, 5, 12));
    expect(target(id)).toEqual(first);

    markGoalsTargetReached([]); // nothing to do
    markGoalsTargetReached(["missing"]); // unknown ids are skipped
    deleteGoal(id);
    expect(() => markGoalsTargetReached([id])).not.toThrow();
  });

  it("useNewlyReachedGoals lists active goals that reached the target until they're marked", async () => {
    await setup();
    const id = addGoal(
      fields({ countsFrom: AUG, targetPaise: 50_000_00 }),
      TODAY,
    );
    const achieved = addGoal(
      fields({ countsFrom: AUG, targetPaise: 40_000_00 }),
      TODAY,
    );
    // ₹30,000 from Aug's cycle + ₹20,000 added: past its target, but achieved.
    addGoalEntry(achieved, { amountPaise: 20_000_00, date: TODAY });
    markGoalAchieved(achieved);
    const { result } = await renderHook(() => useNewlyReachedGoals(TODAY));
    expect(result.current).toEqual([]);

    // ₹30,000 from Aug's cycle + ₹20,000 added reaches the target.
    let deposit = "";
    await act(async () => {
      deposit = addGoalEntry(id, { amountPaise: 20_000_00, date: TODAY });
    });
    expect(result.current.map((v) => v.goal.id)).toEqual([id]);

    await act(async () => markGoalsTargetReached([id]));
    expect(result.current).toEqual([]);

    // Dropping under the target and reaching it again isn't news.
    await act(async () => deleteGoalEntry(deposit));
    await act(async () => {
      addGoalEntry(id, { amountPaise: 25_000_00, date: TODAY });
    });
    expect(view(id).progress.reached).toBe(true);
    expect(result.current).toEqual([]);
  });
});

describe("hooks", () => {
  it("useGoals and useGoal follow goal, entry and spending writes", async () => {
    await setup();
    const id = addGoal(fields({ countsFrom: AUG }), TODAY);
    const list = await renderHook(() => useGoals(TODAY));
    const one = await renderHook(() => useGoal(id, TODAY));
    expect(list.result.current.map((g) => g.progress.savedPaise)).toEqual([
      30_000_00,
    ]);

    await act(async () => {
      spend(1_000_00, "2026-09-10");
    });
    expect(one.result.current?.progress.savedPaise).toBe(29_000_00);

    await act(async () => {
      addGoalEntry(id, { amountPaise: 1_000_00, date: TODAY });
    });
    expect(list.result.current[0].progress.savedPaise).toBe(30_000_00);

    let second = "";
    await act(async () => {
      second = addGoal(fields({ name: "Phone" }), TODAY);
    });
    expect(list.result.current.map((g) => g.goal.id)).toEqual([id, second]);

    await act(async () => deleteGoal(id));
    expect(one.result.current).toBeUndefined();
  });

  it("usePinnedGoal follows pins", async () => {
    await setup();
    const id = addGoal(fields(), TODAY);
    const { result } = await renderHook(() => usePinnedGoal(TODAY));
    expect(result.current).toBeUndefined();
    await act(async () => pinGoal(id));
    expect(result.current?.goal.id).toBe(id);
    await act(async () => unpinGoal());
    expect(result.current).toBeUndefined();
  });
});
