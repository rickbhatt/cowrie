import {
  changeCycleEnd,
  ensureCycles,
  getCycleForDate,
  getCycleRepeat,
  listCycles,
  setCycleBudget,
} from "./cycles";
import { listCategories } from "./categories";
import { NotFoundError } from "./errors";
import { addExpense, listExpenses, updateExpense } from "./expenses";
import { getActiveLedger } from "./ledgers";
import { setDefaultBudget } from "./settings";
import { setupData } from "./test-utils";

/** Seeded data with the ledger's month day set directly. */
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

describe("changeCycleEnd", () => {
  it("extends the current cycle; the next one repeats the new range", async () => {
    await setup(25);
    ensureCycles("2026-10-01");
    ensureCycles("2026-11-10");
    const change = changeCycleEnd("2026-11-27", "2026-11-10");
    expect(change.next).toEqual({
      startDate: "2026-11-28",
      endDate: "2026-12-31",
    });
    // The finished cycle keeps its dates.
    expect(ranges()).toEqual([
      "2026-09-25..2026-10-24",
      "2026-10-25..2026-11-27",
    ]);
    ensureCycles("2026-11-28");
    expect(ranges().at(-1)).toBe("2026-11-28..2026-12-31");
    expect(getActiveLedger().cycleStartDay).toBe(25);
  });

  it("back to a calendar month: monthly again", async () => {
    await setup(25);
    ensureCycles("2026-11-10");
    changeCycleEnd("2026-11-27", "2026-11-10");
    changeCycleEnd("2026-11-24", "2026-11-10");
    ensureCycles("2026-12-30");
    expect(ranges()).toEqual([
      "2026-10-25..2026-11-24",
      "2026-11-25..2026-12-24",
      "2026-12-25..2027-01-24",
    ]);
  });

  it("ending early starts a month from today, with the default budget", async () => {
    await setup(25);
    ensureCycles("2026-11-16");
    setDefaultBudget(3_000_000);
    const change = changeCycleEnd("2026-11-15", "2026-11-16");
    expect(change.endedEarly).toBe(true);
    expect(ranges()).toEqual([
      "2026-10-25..2026-11-15",
      "2026-11-16..2026-12-15",
    ]);
    expect(getCycleForDate("2026-11-16")?.budgetPaise).toBe(3_000_000);
    expect(getActiveLedger().cycleStartDay).toBe(16);
    ensureCycles("2026-12-20");
    expect(ranges().at(-1)).toBe("2026-12-16..2027-01-15");
  });

  it("ending early a day-count cycle keeps its length", async () => {
    await setup(1);
    ensureCycles("2026-11-10");
    changeCycleEnd("2026-12-15", "2026-11-10"); // 1 Nov – 15 Dec: 45 days
    changeCycleEnd("2026-11-19", "2026-11-20");
    expect(ranges()).toEqual([
      "2026-11-01..2026-11-19",
      "2026-11-20..2027-01-03",
    ]);
  });

  it("moves entries with the boundary, by date", async () => {
    await setup(25);
    ensureCycles("2026-11-16");
    const [categoryId] = listCategories().map((c) => c.id);
    addExpense({
      amountPaise: 500,
      date: "2026-11-16",
      categoryId,
      paymentMethod: "upi",
    });
    changeCycleEnd("2026-11-15", "2026-11-16");
    const started = getCycleForDate("2026-11-16")!;
    expect(
      listExpenses({ from: started.startDate, to: started.endDate }),
    ).toHaveLength(1);
  });

  it("removes cycles after the current one (clock went back)", async () => {
    await setup(25);
    ensureCycles("2026-11-10");
    ensureCycles("2026-12-01");
    changeCycleEnd("2026-11-20", "2026-11-10");
    expect(ranges()).toEqual(["2026-10-25..2026-11-20"]);
  });

  it("refuses an end before yesterday and leaves everything as it was", async () => {
    await setup(25);
    ensureCycles("2026-11-10");
    expect(() => changeCycleEnd("2026-11-08", "2026-11-10")).toThrow(
      RangeError,
    );
    expect(() => changeCycleEnd("2026-11-xx", "2026-11-10")).toThrow();
    expect(ranges()).toEqual(["2026-10-25..2026-11-24"]);
    expect(getActiveLedger().cycleStartDay).toBe(25);
  });

  it("does nothing for the same end", async () => {
    await setup(25);
    ensureCycles("2026-11-10");
    const before = listCycles()[0]!.updatedAt;
    changeCycleEnd("2026-11-24", "2026-11-10");
    expect(listCycles()[0]!.updatedAt).toEqual(before);
  });
});

describe("getCycleRepeat", () => {
  it("says how the next cycle repeats today's", async () => {
    await setup(25);
    ensureCycles("2026-11-10");
    expect(getCycleRepeat("2026-11-10")).toEqual({
      kind: "monthly",
      monthDay: 25,
    });
    changeCycleEnd("2026-11-27", "2026-11-10");
    expect(getCycleRepeat("2026-11-10")).toEqual({ kind: "days", days: 34 });
    expect(getCycleRepeat("2020-01-01")).toBeUndefined();
  });
});
