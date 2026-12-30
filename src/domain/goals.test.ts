import type { GoalCycle, GoalEntryInput, GoalInput } from "@/types";

import {
  MAX_PROJECTED_CYCLES,
  PACE_CYCLES,
  countedCycles,
  cycleCloseSummary,
  cycleSavings,
  defaultCountsFrom,
  finishedInPause,
  goalProgress,
  goalTrack,
  projectFinish,
  savingsPace,
  targetPlan,
  updateGoalPauses,
} from "./goals";

const cycle = (
  startDate: string,
  endDate: string,
  incomePaise: number,
  spentPaise: number,
): GoalCycle => ({ startDate, endDate, incomePaise, spentPaise });

/** Monthly cycles from the 14th. Today is 2 Dec 2026, so 14 Nov – 13 Dec is running. */
const TODAY = "2026-12-02";
const MONTH_DAY = 14;
const AUG = cycle("2026-08-14", "2026-09-13", 100_000_00, 70_000_00); // +30,000
const SEP = cycle("2026-09-14", "2026-10-13", 100_000_00, 110_000_00); // overspent: 0
const OCT = cycle("2026-10-14", "2026-11-13", 0, 20_000_00); // no income: 0
const NOV = cycle("2026-11-14", "2026-12-13", 100_000_00, 5_000_00); // running
const CYCLES = [NOV, SEP, AUG, OCT];
const CURRENT = { startDate: NOV.startDate, endDate: NOV.endDate };

const goal = (overrides: Partial<GoalInput> = {}): GoalInput => ({
  targetPaise: 100_000_00,
  targetDate: null,
  startingPaise: 0,
  countsFrom: "2026-08-14",
  achievedOn: null,
  ...overrides,
});

const entry = (
  kind: GoalEntryInput["kind"],
  date: string,
  amountPaise: number,
): GoalEntryInput => ({ kind, date, amountPaise });

describe("cycleSavings", () => {
  it("is income − spent", () => {
    expect(cycleSavings(AUG)).toBe(30_000_00);
  });

  it("is 0 when overspent: overspending isn't taken out of a goal", () => {
    expect(cycleSavings(SEP)).toBe(0);
  });

  it("is 0 with no income", () => {
    expect(cycleSavings(OCT)).toBe(0);
  });
});

describe("cycleCloseSummary", () => {
  const named = (name: string, overrides: Partial<GoalInput> = {}) => ({
    ...goal(overrides),
    name,
  });

  it("gives the savings and the active goals the cycle counts toward, in order", () => {
    const phone = named("Phone");
    const bike = named("Bike", { countsFrom: AUG.startDate });
    expect(cycleCloseSummary(AUG, [phone, bike])).toEqual({
      savedPaise: 30_000_00,
      goals: [phone, bike],
    });
  });

  it("leaves out achieved goals and goals that start counting later", () => {
    const phone = named("Phone");
    const done = named("Done", { achievedOn: "2026-09-20" });
    const later = named("Later", { countsFrom: "2026-09-14" });
    expect(cycleCloseSummary(AUG, [done, phone, later])?.goals).toEqual([
      phone,
    ]);
  });

  it("is null with no income", () => {
    expect(cycleCloseSummary(OCT, [named("Phone")])).toBeNull();
  });

  it("is null when nothing was saved (overspent)", () => {
    expect(cycleCloseSummary(SEP, [named("Phone")])).toBeNull();
  });

  it("is null when it counts toward no active goal", () => {
    expect(cycleCloseSummary(AUG, [])).toBeNull();
    expect(
      cycleCloseSummary(AUG, [named("Done", { achievedOn: "2026-09-01" })]),
    ).toBeNull();
    expect(
      cycleCloseSummary(AUG, [named("Later", { countsFrom: "2026-09-14" })]),
    ).toBeNull();
  });
});

describe("defaultCountsFrom", () => {
  it("is the start of the cycle the goal is created in", () => {
    expect(defaultCountsFrom(CYCLES, "2026-12-02")).toBe("2026-11-14");
    expect(defaultCountsFrom(CYCLES, "2026-12-13")).toBe("2026-11-14");
  });

  it("falls back to the day itself with no cycle for it", () => {
    expect(defaultCountsFrom(CYCLES, "2027-03-01")).toBe("2027-03-01");
  });
});

describe("countedCycles", () => {
  it("lists finished cycles oldest first, leaving out the running one", () => {
    const counted = countedCycles(goal(), CYCLES, [], TODAY);
    expect(counted.map((c) => c.cycle)).toEqual([AUG, SEP, OCT]);
    expect(counted.map((c) => c.amountPaise)).toEqual([30_000_00, 0, 0]);
    expect(counted.every((c) => !c.overridden)).toBe(true);
  });

  it("counts a cycle once it has finished", () => {
    const counted = countedCycles(goal(), CYCLES, [], "2026-12-14");
    expect(counted.at(-1)?.cycle).toBe(NOV);
    expect(counted.at(-1)?.amountPaise).toBe(95_000_00);
  });

  it("starts from countsFrom", () => {
    const counted = countedCycles(
      goal({ countsFrom: "2026-09-14" }),
      CYCLES,
      [],
      TODAY,
    );
    expect(counted.map((c) => c.cycle)).toEqual([SEP, OCT]);
  });

  it("stops at cycles that finished before the goal was achieved", () => {
    const counted = countedCycles(
      goal({ achievedOn: "2026-10-13" }),
      CYCLES,
      [],
      TODAY,
    );
    expect(counted.map((c) => c.cycle)).toEqual([AUG]);
    const nextDay = countedCycles(
      goal({ achievedOn: "2026-10-14" }),
      CYCLES,
      [],
      TODAY,
    );
    expect(nextDay.map((c) => c.cycle)).toEqual([AUG, SEP]);
  });

  it("uses a cycle override, keeping the live amount beside it", () => {
    const counted = countedCycles(
      goal(),
      CYCLES,
      [
        entry("cycle", SEP.startDate, -1_000_00),
        entry("cycle", OCT.startDate, 5_000_00),
      ],
      TODAY,
    );
    expect(counted[1]).toMatchObject({
      livePaise: 0,
      amountPaise: -1_000_00,
      overridden: true,
    });
    expect(counted[2]).toMatchObject({
      livePaise: 0,
      amountPaise: 5_000_00,
      overridden: true,
    });
  });

  it("lets the last override for a cycle win", () => {
    const counted = countedCycles(
      goal(),
      [AUG],
      [
        entry("cycle", AUG.startDate, 1_00),
        entry("cycle", AUG.startDate, 2_00),
      ],
      TODAY,
    );
    expect(counted[0].amountPaise).toBe(2_00);
  });

  it("ignores overrides for cycles that don't count, and manual entries", () => {
    const counted = countedCycles(
      goal({ countsFrom: SEP.startDate }),
      CYCLES,
      [
        entry("cycle", AUG.startDate, 9_00),
        entry("manual", SEP.startDate, 9_00),
      ],
      TODAY,
    );
    expect(counted.map((c) => c.overridden)).toEqual([false, false]);
  });
});

describe("goalProgress", () => {
  it("adds the starting amount, counted cycles and manual entries", () => {
    const progress = goalProgress(
      goal({ startingPaise: 10_000_00 }),
      CYCLES,
      [
        entry("manual", "2026-11-20", 5_000_00),
        entry("manual", "2026-11-25", -2_000_00),
      ],
      TODAY,
    );
    expect(progress).toMatchObject({
      startingPaise: 10_000_00,
      cyclesPaise: 30_000_00,
      manualPaise: 3_000_00,
      savedPaise: 43_000_00,
      targetPaise: 100_000_00,
      remainingPaise: 57_000_00,
      ratio: 0.43,
      reached: false,
    });
    expect(progress.counted).toHaveLength(3);
  });

  it("doesn't go down for overspent cycles", () => {
    const progress = goalProgress(
      goal({ countsFrom: SEP.startDate, startingPaise: 5_000_00 }),
      CYCLES,
      [],
      TODAY,
    );
    expect(progress.cyclesPaise).toBe(0);
    expect(progress.savedPaise).toBe(5_000_00);
  });

  it("can go negative with a withdrawal, but the ratio never goes below 0", () => {
    const progress = goalProgress(
      goal({ countsFrom: SEP.startDate }),
      CYCLES,
      [entry("manual", "2026-11-20", -10_000_00)],
      TODAY,
    );
    expect(progress.savedPaise).toBe(-10_000_00);
    expect(progress.ratio).toBe(0);
    expect(progress.remainingPaise).toBe(110_000_00);
  });

  it("isn't capped at the target", () => {
    const progress = goalProgress(
      goal({ targetPaise: 20_000_00 }),
      CYCLES,
      [entry("manual", "2026-11-20", 10_000_00)],
      TODAY,
    );
    expect(progress.savedPaise).toBe(40_000_00);
    expect(progress.ratio).toBe(2);
    expect(progress.remainingPaise).toBe(0);
    expect(progress.reached).toBe(true);
  });

  it("is reached exactly at the target", () => {
    const progress = goalProgress(
      goal({ targetPaise: 30_000_00 }),
      CYCLES,
      [],
      TODAY,
    );
    expect(progress.reached).toBe(true);
    expect(progress.ratio).toBe(1);
  });

  it("has no ratio for a target that isn't positive", () => {
    expect(goalProgress(goal({ targetPaise: 0 }), [], [], TODAY).ratio).toBe(
      null,
    );
  });

  it("counts the same savings toward every goal", () => {
    const a = goalProgress(goal(), CYCLES, [], TODAY);
    const b = goalProgress(goal({ targetPaise: 5_000_00 }), CYCLES, [], TODAY);
    expect(a.cyclesPaise).toBe(b.cyclesPaise);
  });
});

describe("savingsPace", () => {
  it("averages finished cycles with income, leaving out the running one", () => {
    // AUG +30,000 and SEP overspent (0); OCT had no income, NOV is running.
    expect(savingsPace(CYCLES, TODAY)).toEqual({
      cycleCount: 2,
      averagePaise: 15_000_00,
    });
  });

  it("is null with no finished cycle with income", () => {
    expect(savingsPace([OCT, NOV], TODAY)).toBeNull();
    expect(savingsPace([], TODAY)).toBeNull();
  });

  it(`uses only the ${PACE_CYCLES} most recent cycles`, () => {
    const old = cycle("2025-01-01", "2025-01-31", 100_000_00, 0);
    const recent = Array.from({ length: PACE_CYCLES }, (_, i) =>
      cycle(`2026-0${i + 1}-01`, `2026-0${i + 1}-28`, 10_000_00, 0),
    );
    expect(savingsPace([old, ...recent], TODAY)).toEqual({
      cycleCount: PACE_CYCLES,
      averagePaise: 10_000_00,
    });
  });

  it("rounds to the paisa", () => {
    const a = cycle("2026-01-01", "2026-01-31", 10, 0);
    const b = cycle("2026-02-01", "2026-02-28", 10, 9);
    expect(savingsPace([a, b], TODAY)?.averagePaise).toBe(6);
  });
});

describe("targetPlan", () => {
  it("is null without a target date", () => {
    expect(targetPlan(goal(), 10_000_00, CURRENT, MONTH_DAY)).toBeNull();
  });

  it("splits what's left over the cycles finishing by the target date", () => {
    // 13 Dec, 13 Jan, 13 Feb finish by 13 Feb 2027.
    expect(
      targetPlan(
        goal({ targetDate: "2027-02-13" }),
        30_000_00,
        CURRENT,
        MONTH_DAY,
      ),
    ).toEqual({ kind: "per-cycle", perCyclePaise: 10_000_00, cyclesLeft: 3 });
  });

  it("leaves out a cycle that ends after the target date", () => {
    expect(
      targetPlan(
        goal({ targetDate: "2027-02-12" }),
        30_000_00,
        CURRENT,
        MONTH_DAY,
      ),
    ).toMatchObject({ cyclesLeft: 2, perCyclePaise: 15_000_00 });
  });

  it("rounds up to the paisa", () => {
    expect(
      targetPlan(goal({ targetDate: "2027-02-13" }), 100, CURRENT, MONTH_DAY),
    ).toMatchObject({ perCyclePaise: 34 });
  });

  it("only counts cycles from countsFrom", () => {
    expect(
      targetPlan(
        goal({ targetDate: "2027-02-13", countsFrom: "2026-12-14" }),
        30_000_00,
        CURRENT,
        MONTH_DAY,
      ),
    ).toMatchObject({ cyclesLeft: 2 });
  });

  it("has no cycles left when the running cycle ends after the target date", () => {
    expect(
      targetPlan(
        goal({ targetDate: "2026-12-10" }),
        30_000_00,
        CURRENT,
        MONTH_DAY,
      ),
    ).toEqual({ kind: "no-cycles-left" });
  });

  it("is reached with nothing left", () => {
    expect(
      targetPlan(goal({ targetDate: "2027-02-13" }), 0, CURRENT, MONTH_DAY),
    ).toEqual({ kind: "reached" });
  });

  it("is achieved once the goal is marked achieved", () => {
    expect(
      targetPlan(
        goal({ targetDate: "2027-02-13", achievedOn: "2026-11-20" }),
        30_000_00,
        CURRENT,
        MONTH_DAY,
      ),
    ).toEqual({ kind: "achieved" });
  });

  it("repeats a day-count cycle with the same number of days", () => {
    // 10-day cycles: 1–10 Dec, 11–20 Dec, 21–30 Dec.
    const tenDays = { startDate: "2026-12-01", endDate: "2026-12-10" };
    expect(
      targetPlan(
        goal({ targetDate: "2026-12-30", countsFrom: "2026-12-01" }),
        30_000_00,
        tenDays,
        1,
      ),
    ).toMatchObject({ cyclesLeft: 3 });
  });
});

describe("projectFinish", () => {
  const pace = (averagePaise: number) => ({ cycleCount: 3, averagePaise });

  it("counts the cycles needed at the current pace, from the running one", () => {
    expect(
      projectFinish(goal(), 25_000_00, pace(10_000_00), CURRENT, MONTH_DAY),
    ).toEqual({ kind: "cycles", cyclesNeeded: 3, finishDate: "2027-02-13" });
  });

  it("finishes with the running cycle when one cycle is enough", () => {
    expect(
      projectFinish(goal(), 5_000_00, pace(10_000_00), CURRENT, MONTH_DAY),
    ).toEqual({ kind: "cycles", cyclesNeeded: 1, finishDate: "2026-12-13" });
  });

  it("skips cycles before countsFrom", () => {
    expect(
      projectFinish(
        goal({ countsFrom: "2027-01-14" }),
        5_000_00,
        pace(10_000_00),
        CURRENT,
        MONTH_DAY,
      ),
    ).toEqual({ kind: "cycles", cyclesNeeded: 1, finishDate: "2027-02-13" });
  });

  it("is reached with nothing left", () => {
    expect(projectFinish(goal(), 0, null, CURRENT, MONTH_DAY)).toEqual({
      kind: "reached",
    });
  });

  it("has no history without a pace", () => {
    expect(projectFinish(goal(), 1_00, null, CURRENT, MONTH_DAY)).toEqual({
      kind: "no-history",
    });
  });

  it("shows no savings for a pace of zero or less", () => {
    expect(projectFinish(goal(), 1_00, pace(0), CURRENT, MONTH_DAY)).toEqual({
      kind: "no-savings",
    });
    expect(
      projectFinish(goal(), 1_00, pace(-5_00), CURRENT, MONTH_DAY),
    ).toEqual({ kind: "no-savings" });
  });

  it(`is too far past ${MAX_PROJECTED_CYCLES} cycles`, () => {
    expect(
      projectFinish(
        goal(),
        (MAX_PROJECTED_CYCLES + 1) * 1_00,
        pace(1_00),
        CURRENT,
        MONTH_DAY,
      ),
    ).toEqual({ kind: "too-far" });
    expect(
      projectFinish(
        goal(),
        MAX_PROJECTED_CYCLES * 1_00,
        pace(1_00),
        CURRENT,
        MONTH_DAY,
      ),
    ).toMatchObject({ kind: "cycles", cyclesNeeded: MAX_PROJECTED_CYCLES });
  });

  it("is achieved once the goal is marked achieved", () => {
    expect(
      projectFinish(
        goal({ achievedOn: "2026-11-20" }),
        1_00,
        pace(10_000_00),
        CURRENT,
        MONTH_DAY,
      ),
    ).toEqual({ kind: "achieved" });
  });
});

describe("goalTrack", () => {
  const withDate = goal({ targetDate: "2027-02-13" });

  it("is null without a target date", () => {
    expect(goalTrack(goal(), { kind: "no-history" })).toBeNull();
  });

  it("is on track when the pace finishes by the target date", () => {
    expect(
      goalTrack(withDate, {
        kind: "cycles",
        cyclesNeeded: 3,
        finishDate: "2027-02-13",
      }),
    ).toBe("on-track");
  });

  it("is behind when the pace finishes after it", () => {
    expect(
      goalTrack(withDate, {
        kind: "cycles",
        cyclesNeeded: 4,
        finishDate: "2027-03-13",
      }),
    ).toBe("behind");
    expect(goalTrack(withDate, { kind: "no-savings" })).toBe("behind");
    expect(goalTrack(withDate, { kind: "too-far" })).toBe("behind");
  });

  it("is unknown with no pace yet or once achieved", () => {
    expect(goalTrack(withDate, { kind: "no-history" })).toBe("unknown");
    expect(goalTrack(withDate, { kind: "achieved" })).toBe("unknown");
  });

  it("is reached once the target is", () => {
    expect(goalTrack(withDate, { kind: "reached" })).toBe("reached");
  });
});

describe("pauses", () => {
  it("opens one when filling stops and closes it when it's back on", () => {
    expect(updateGoalPauses([], true, "2026-10-01")).toEqual([]);
    const off = updateGoalPauses([], false, "2026-10-01");
    expect(off).toEqual([{ from: "2026-10-01", to: null }]);
    // Turning the other switch off too doesn't restart it.
    expect(updateGoalPauses(off, false, "2026-10-05")).toEqual(off);
    const on = updateGoalPauses(off, true, "2026-11-20");
    expect(on).toEqual([{ from: "2026-10-01", to: "2026-11-20" }]);
    expect(updateGoalPauses(on, true, "2026-11-25")).toEqual(on);
    expect(updateGoalPauses(on, false, "2026-12-01")).toEqual([
      ...on,
      { from: "2026-12-01", to: null },
    ]);
  });

  it("covers only cycles that finished during one", () => {
    const pauses = [{ from: "2026-10-01", to: "2026-11-20" }];
    const ends = (endDate: string) => finishedInPause({ endDate }, pauses);
    expect(ends("2026-09-30")).toBe(false); // finished before it
    expect(ends("2026-10-01")).toBe(true); // still running that day
    expect(ends("2026-11-19")).toBe(true);
    expect(ends("2026-11-20")).toBe(false); // still running when it's back on
    expect(
      finishedInPause({ endDate: "2027-01-01" }, [
        { from: "2026-12-01", to: null },
      ]),
    ).toBe(true);
    expect(finishedInPause({ endDate: "2026-10-01" }, [])).toBe(false);
  });

  it("is empty when it's off and on again the same day", () => {
    const pauses = [{ from: "2026-10-01", to: "2026-10-01" }];
    expect(finishedInPause({ endDate: "2026-10-01" }, pauses)).toBe(false);
  });
});
