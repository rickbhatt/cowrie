import { insertCycles } from "@/db/mutations/cycles.mutations";
import type { CalendarDate } from "@/types";

import { getCycleOverview } from "./cycle-overview";
import {
  changeCycleEnd,
  changePeriodEnd,
  ensureCycles,
  getCycleRepeat,
  getPeriod,
  listCycles,
  needsFirstCycle,
  startFirstCycle,
} from "./cycles";
import { getDatabase } from "./database";
import { NotFoundError } from "./errors";
import { setLedgerSwitches } from "./ledger-switches";
import { getActiveLedger } from "./ledgers";
import { activateOtherLedger, setupData } from "./test-utils";

const ranges = () =>
  listCycles()
    .map((c) => `${c.startDate}..${c.endDate}`)
    .reverse();

/** A second, active ledger with Cycles off and one period. */
async function withPeriod(
  startDate: CalendarDate,
  endDate: CalendarDate | null,
) {
  const { raw } = await setupData();
  const ledgerId = activateOtherLedger(raw);
  raw.exec(`UPDATE ledgers SET uses_cycles = 0 WHERE id = '${ledgerId}'`);
  insertCycles(getDatabase(), [{ id: "period", ledgerId, startDate, endDate }]);
  return ledgerId;
}

/** The Personal ledger on 14 Nov – 13 Dec, Cycles on. */
async function withCycles() {
  const { ledgerId } = await setupData();
  startFirstCycle(
    { startDate: "2026-11-14", endDate: "2026-12-13" },
    "2026-11-20",
  );
  return ledgerId;
}

describe("a ledger with Cycles off", () => {
  it("never gets a next cycle", async () => {
    await withPeriod("2026-12-03", "2026-12-09");
    expect(ensureCycles("2027-03-01")).toBe(0);
    expect(ranges()).toEqual(["2026-12-03..2026-12-09"]);
    expect(getCycleRepeat("2026-12-05")).toBeUndefined();
  });

  it("needs no first cycle, with or without an end date", async () => {
    await withPeriod("2026-12-03", null);
    expect(needsFirstCycle()).toBe(false);
    expect(ensureCycles("2027-03-01")).toBe(0);
  });

  it("closes on its own on the end date and stays on screen", async () => {
    await withPeriod("2026-12-03", "2026-12-09");
    const status = (today: CalendarDate) =>
      getCycleOverview(null, today)?.summary.status;
    expect(status("2026-12-01")).toBe("upcoming");
    expect(status("2026-12-09")).toBe("running");
    expect(status("2026-12-10")).toBe("finished");
  });

  it("refuses the repeating-cycle way of moving an end", async () => {
    await withPeriod("2026-12-03", "2026-12-09");
    expect(() => changeCycleEnd("2026-12-12", "2026-12-05")).toThrow(
      "Cycles are off",
    );
  });
});

describe("changePeriodEnd", () => {
  it("reopens a closed period, trims it, and removes or sets its end", async () => {
    const id = await withPeriod("2026-12-03", "2026-12-09");
    changePeriodEnd(id, "2027-01-15");
    expect(getCycleOverview(null, "2027-01-01")?.summary.status).toBe(
      "running",
    );
    changePeriodEnd(id, "2026-12-05");
    expect(ranges()).toEqual(["2026-12-03..2026-12-05"]);
    changePeriodEnd(id, null);
    expect(getPeriod(id)?.endDate).toBeNull();
    changePeriodEnd(id, "2026-12-09");
    expect(ranges()).toEqual(["2026-12-03..2026-12-09"]);
  });

  it("refuses an end before the start, a missing ledger, and Cycles on", async () => {
    const id = await withPeriod("2026-12-03", "2026-12-09");
    expect(() => changePeriodEnd(id, "2026-12-02")).toThrow(RangeError);
    expect(() => changePeriodEnd("nope", null)).toThrow(NotFoundError);
    setLedgerSwitches(id, { usesCycles: true }, "2026-12-05");
    expect(() => changePeriodEnd(id, null)).toThrow("Cycles are on");
  });
});

describe("turning Cycles off", () => {
  it("makes the current cycle the last one", async () => {
    const id = await withCycles();
    setLedgerSwitches(id, { usesCycles: false }, "2026-12-01");
    expect(ensureCycles("2027-02-01")).toBe(0);
    expect(ranges()).toEqual(["2026-11-14..2026-12-13"]);
  });

  it("adds the cycles that were due first", async () => {
    const id = await withCycles();
    setLedgerSwitches(id, { usesCycles: false }, "2026-12-20");
    expect(getPeriod(id)).toMatchObject({
      startDate: "2026-12-14",
      endDate: "2027-01-13",
    });
  });

  it("removes cycles after today's (clock went back)", async () => {
    const id = await withCycles();
    ensureCycles("2026-12-20");
    setLedgerSwitches(id, { usesCycles: false }, "2026-12-01");
    expect(ranges()).toEqual(["2026-11-14..2026-12-13"]);
  });
});

describe("turning Cycles on", () => {
  it("repeats the period's range up to today", async () => {
    const id = await withPeriod("2026-12-03", "2026-12-09");
    setLedgerSwitches(id, { usesCycles: true }, "2026-12-20");
    expect(ranges()).toEqual([
      "2026-12-03..2026-12-09",
      "2026-12-10..2026-12-16",
      "2026-12-17..2026-12-23",
    ]);
  });

  it("cuts an open-ended period into months from its start", async () => {
    const id = await withPeriod("2026-10-31", null);
    setLedgerSwitches(id, { usesCycles: true }, "2026-12-20");
    expect(ranges()).toEqual([
      "2026-10-31..2026-11-29",
      "2026-11-30..2026-12-30",
    ]);
    expect(getActiveLedger().cycleStartDay).toBe(31);
  });

  it("refuses a period that hasn't started and changes nothing", async () => {
    const id = await withPeriod("2026-12-03", null);
    expect(() =>
      setLedgerSwitches(id, { usesCycles: true }, "2026-12-01"),
    ).toThrow(RangeError);
    expect(getActiveLedger().usesCycles).toBe(false);
    expect(getPeriod(id)?.endDate).toBeNull();
  });

  it("leaves a ledger without a period to pick its first cycle", async () => {
    const { ledgerId } = await setupData();
    setLedgerSwitches(ledgerId, { usesCycles: false }, "2026-12-01");
    setLedgerSwitches(ledgerId, { usesCycles: true }, "2026-12-01");
    expect(needsFirstCycle()).toBe(true);
  });
});

describe("goal pauses on Personal", () => {
  it("still cover the period when its end moves to before the pause", async () => {
    const id = await withCycles();
    setLedgerSwitches(id, { usesCycles: false }, "2026-12-01");
    changePeriodEnd(id, "2026-11-25");
    expect(getActiveLedger().goalPauses).toEqual([
      { from: "2026-11-25", to: null },
    ]);
    setLedgerSwitches(id, { usesCycles: true }, "2026-12-05");
    expect(getActiveLedger().goalPauses).toEqual([
      { from: "2026-11-25", to: "2026-12-05" },
    ]);
  });

  it("cover the first month an open-ended period is cut into", async () => {
    const { ledgerId: id } = await setupData();
    startFirstCycle(
      { startDate: "2026-10-01", endDate: "2026-11-20" },
      "2026-10-05",
    );
    setLedgerSwitches(id, { usesCycles: false }, "2026-11-10");
    changePeriodEnd(id, null);
    setLedgerSwitches(id, { usesCycles: true }, "2026-11-15");
    expect(ranges()[0]).toBe("2026-10-01..2026-10-31");
    expect(getActiveLedger().goalPauses).toEqual([
      { from: "2026-10-31", to: "2026-11-15" },
    ]);
  });
});
