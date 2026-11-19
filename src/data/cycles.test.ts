import {
  changeCycleStartDay,
  ensureCycles,
  getCycleForDate,
  listCycles,
  setCycleBudget,
  startNewCycleToday,
} from "./cycles";
import { listCategories } from "./categories";
import { NotFoundError } from "./errors";
import { addExpense, listExpenses, updateExpense } from "./expenses";
import { addIncome } from "./incomes";
import { getActiveLedger } from "./ledgers";
import { setDefaultBudget } from "./settings";
import { setupData } from "./test-utils";

/** Seeded data with the cycle start day set directly (as onboarding would). */
async function setup(startDay: number) {
  const data = await setupData();
  data.raw.exec(`UPDATE ledgers SET cycle_start_day = ${startDay}`);
  return data;
}

const ranges = () =>
  listCycles()
    .map((c) => `${c.startDate}..${c.endDate}`)
    .reverse();

describe("ensureCycles", () => {
  it("creates the cycle containing today on first launch", async () => {
    await setup(25);
    expect(ensureCycles("2026-11-19")).toBe(1);
    expect(ranges()).toEqual(["2026-10-25..2026-11-24"]);
  });

  it("is a no-op while today is covered", async () => {
    await setup(25);
    ensureCycles("2026-11-19");
    expect(ensureCycles("2026-11-24")).toBe(0);
    expect(listCycles()).toHaveLength(1);
  });

  it("fills every cycle the app wasn't opened for", async () => {
    await setup(25);
    ensureCycles("2026-11-19");
    expect(ensureCycles("2027-01-30")).toBe(3);
    expect(ranges()).toEqual([
      "2026-10-25..2026-11-24",
      "2026-11-25..2026-12-24",
      "2026-12-25..2027-01-24",
      "2027-01-25..2027-02-24",
    ]);
  });

  it("clamps a start day of 31 to the month's last day", async () => {
    await setup(31);
    ensureCycles("2027-02-15");
    ensureCycles("2027-03-30");
    expect(ranges()).toEqual([
      "2027-01-31..2027-02-27",
      "2027-02-28..2027-03-30",
    ]);
  });

  it("carries the default budget into new cycles", async () => {
    await setup(1);
    ensureCycles("2026-11-19");
    setDefaultBudget(3_000_000);
    ensureCycles("2026-12-02");
    expect(listCycles().map((c) => c.budgetPaise)).toEqual([3_000_000, null]);
  });
});

describe("cycle lookups", () => {
  it("finds the cycle for a date; entries follow their date", async () => {
    await setup(25);
    ensureCycles("2026-11-20");
    ensureCycles("2026-12-01");
    const [categoryId] = listCategories().map((c) => c.id);
    const id = addExpense({
      amountPaise: 100,
      date: "2026-11-24",
      categoryId,
      paymentMethod: "cash",
    });

    const november = getCycleForDate("2026-11-24")!;
    const december = getCycleForDate("2026-11-25")!;
    const inCycle = (c: typeof november) =>
      listExpenses({ from: c.startDate, to: c.endDate }).map((e) => e.id);
    expect(inCycle(november)).toEqual([id]);

    updateExpense(id, { date: "2026-11-25" });
    expect(inCycle(november)).toEqual([]);
    expect(inCycle(december)).toEqual([id]);
    expect(getCycleForDate("2026-01-01")).toBeUndefined();
  });

  it("sets and clears one cycle's budget", async () => {
    await setup(1);
    ensureCycles("2026-11-19");
    const [cycle] = listCycles();
    setCycleBudget(cycle.id, 2_500_000);
    expect(listCycles()[0].budgetPaise).toBe(2_500_000);
    setCycleBudget(cycle.id, null);
    expect(listCycles()[0].budgetPaise).toBeNull();
    expect(() => setCycleBudget(cycle.id, 0)).toThrow(RangeError);
    expect(() => setCycleBudget("nope", 100)).toThrow(NotFoundError);
  });
});

describe("startNewCycleToday", () => {
  it("income came early: ends the current cycle yesterday and starts one today", async () => {
    await setup(25);
    setDefaultBudget(3_000_000);
    ensureCycles("2026-11-16");
    addIncome({ amountPaise: 4_000_000, date: "2026-10-25" });

    const result = startNewCycleToday("2026-11-16");
    expect(result.mode).toBe("early");
    expect(ranges()).toEqual([
      "2026-10-25..2026-11-15",
      "2026-11-16..2026-12-24",
    ]);
    expect(getCycleForDate("2026-11-16")?.budgetPaise).toBe(3_000_000);
    // The next cycle follows on the start day.
    ensureCycles("2026-12-25");
    expect(ranges().at(-1)).toBe("2026-12-25..2027-01-24");
  });

  it("income came late: extends the previous cycle and starts the current one today", async () => {
    await setup(25);
    ensureCycles("2026-11-10");
    ensureCycles("2026-11-30");
    // Income only before the current cycle, none in 25–29 Nov.
    addIncome({ amountPaise: 4_000_000, date: "2026-10-25" });

    const result = startNewCycleToday("2026-11-30");
    expect(result.mode).toBe("late");
    expect(ranges()).toEqual([
      "2026-10-25..2026-11-29",
      "2026-11-30..2026-12-24",
    ]);
  });

  it("income on today itself doesn't count as early", async () => {
    await setup(25);
    ensureCycles("2026-11-10");
    ensureCycles("2026-11-30");
    addIncome({ amountPaise: 4_000_000, date: "2026-11-30" });
    expect(startNewCycleToday("2026-11-30").mode).toBe("late");
  });

  it("creates today's cycle first if it's missing", async () => {
    await setup(25);
    ensureCycles("2026-11-10");
    expect(startNewCycleToday("2026-11-30").mode).toBe("late");
    expect(ranges()).toEqual([
      "2026-10-25..2026-11-29",
      "2026-11-30..2026-12-24",
    ]);
  });

  it("throws on the cycle's first day and writes nothing", async () => {
    await setup(25);
    ensureCycles("2026-11-25");
    const before = ranges();
    expect(() => startNewCycleToday("2026-11-25")).toThrow(RangeError);
    expect(ranges()).toEqual(before);
  });
});

describe("changeCycleStartDay", () => {
  it("moves the running cycle's end and stores the new day", async () => {
    await setup(25);
    ensureCycles("2026-11-10");
    changeCycleStartDay(28, "2026-11-10");

    expect(getActiveLedger().cycleStartDay).toBe(28);
    expect(ranges()).toEqual(["2026-10-25..2026-11-27"]);
    ensureCycles("2026-11-28");
    expect(ranges().at(-1)).toBe("2026-11-28..2026-12-27");
  });

  it("never ends the cycle before today", async () => {
    await setup(25);
    ensureCycles("2026-11-20");
    changeCycleStartDay(15, "2026-11-20");
    expect(ranges()).toEqual(["2026-10-25..2026-12-14"]);
  });

  it("leaves finished cycles alone", async () => {
    await setup(25);
    ensureCycles("2026-10-30");
    ensureCycles("2026-11-30");
    changeCycleStartDay(1, "2026-11-30");
    expect(ranges()).toEqual([
      "2026-10-25..2026-11-24",
      "2026-11-25..2026-12-31",
    ]);
  });

  it("is a no-op for the same day", async () => {
    await setup(25);
    ensureCycles("2026-11-10");
    changeCycleStartDay(25, "2026-11-10");
    expect(ranges()).toEqual(["2026-10-25..2026-11-24"]);
  });

  it("drops cycles after today's (clock went back)", async () => {
    await setup(25);
    ensureCycles("2026-11-10");
    ensureCycles("2026-12-30");
    changeCycleStartDay(1, "2026-11-10");
    expect(ranges()).toEqual(["2026-10-25..2026-11-30"]);
  });

  it("rejects an invalid day", async () => {
    await setup(25);
    ensureCycles("2026-11-10");
    expect(() => changeCycleStartDay(0, "2026-11-10")).toThrow(RangeError);
    expect(() => changeCycleStartDay(32, "2026-11-10")).toThrow(RangeError);
    expect(getActiveLedger().cycleStartDay).toBe(25);
  });
});
