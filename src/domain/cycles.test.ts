import {
  changeCycleStartDay,
  cycleContains,
  cycleLength,
  daysElapsed,
  daysLeft,
  findCycleForDate,
  isCycleStartDate,
  isCycleStartDay,
  naturalCycleFor,
  nextCycleAfter,
  nextCycleStartDate,
  previousCycleBefore,
  planMissingCycles,
  cycleStartDateIn,
  cycleStartDateOnOrBefore,
  startCycleToday,
  type CycleRange,
} from "./cycles";
import { addDays } from "./dates";

const addDaysBefore = (date: string) => addDays(date, -1);

const range = (startDate: string, endDate: string): CycleRange => ({
  startDate,
  endDate,
});

describe("cycle start dates", () => {
  it("clamps 29–31 to the month's last day", () => {
    expect(cycleStartDateIn(2025, 2, 31)).toBe("2025-02-28");
    expect(cycleStartDateIn(2024, 2, 31)).toBe("2024-02-29");
    expect(cycleStartDateIn(2025, 2, 29)).toBe("2025-02-28");
    expect(cycleStartDateIn(2024, 2, 29)).toBe("2024-02-29");
    expect(cycleStartDateIn(2025, 4, 31)).toBe("2025-04-30");
    expect(cycleStartDateIn(2025, 4, 30)).toBe("2025-04-30");
    expect(cycleStartDateIn(2025, 5, 31)).toBe("2025-05-31");
    expect(cycleStartDateIn(2025, 2, 28)).toBe("2025-02-28");
  });

  it("validates the start day", () => {
    expect(isCycleStartDay(1)).toBe(true);
    expect(isCycleStartDay(31)).toBe(true);
    expect(isCycleStartDay(0)).toBe(false);
    expect(isCycleStartDay(32)).toBe(false);
    expect(isCycleStartDay(1.5)).toBe(false);
    expect(() => cycleStartDateIn(2025, 1, 0)).toThrow(RangeError);
    expect(() => planMissingCycles([], 32, "2025-01-01")).toThrow(RangeError);
  });

  it("finds the next start date strictly after a date", () => {
    expect(nextCycleStartDate("2025-10-24", 25)).toBe("2025-10-25");
    expect(nextCycleStartDate("2025-10-25", 25)).toBe("2025-11-25");
    expect(nextCycleStartDate("2025-12-25", 25)).toBe("2026-01-25");
    expect(nextCycleStartDate("2025-01-31", 31)).toBe("2025-02-28");
    expect(nextCycleStartDate("2025-02-28", 31)).toBe("2025-03-31");
  });

  it("finds the start date on or before a date", () => {
    expect(cycleStartDateOnOrBefore("2025-11-16", 25)).toBe("2025-10-25");
    expect(cycleStartDateOnOrBefore("2025-11-25", 25)).toBe("2025-11-25");
    expect(cycleStartDateOnOrBefore("2026-01-10", 25)).toBe("2025-12-25");
    expect(cycleStartDateOnOrBefore("2025-03-15", 31)).toBe("2025-02-28");
  });

  it("knows a clamped date is a start date", () => {
    expect(isCycleStartDate("2025-04-30", 31)).toBe(true);
    expect(isCycleStartDate("2025-02-28", 30)).toBe(true);
    expect(isCycleStartDate("2025-03-30", 31)).toBe(false);
    expect(isCycleStartDate("2025-11-25", 25)).toBe(true);
  });
});

describe("naturalCycleFor", () => {
  it("runs from the start day to the day before the next", () => {
    expect(naturalCycleFor("2025-11-16", 25)).toEqual(
      range("2025-10-25", "2025-11-24"),
    );
    expect(naturalCycleFor("2025-10-25", 25)).toEqual(
      range("2025-10-25", "2025-11-24"),
    );
    expect(naturalCycleFor("2025-11-24", 25)).toEqual(
      range("2025-10-25", "2025-11-24"),
    );
  });

  it("is a calendar month for start day 1", () => {
    expect(naturalCycleFor("2025-02-14", 1)).toEqual(
      range("2025-02-01", "2025-02-28"),
    );
    expect(naturalCycleFor("2024-02-14", 1)).toEqual(
      range("2024-02-01", "2024-02-29"),
    );
    expect(naturalCycleFor("2025-04-30", 1)).toEqual(
      range("2025-04-01", "2025-04-30"),
    );
    expect(naturalCycleFor("2025-12-31", 1)).toEqual(
      range("2025-12-01", "2025-12-31"),
    );
  });

  it("crosses the year boundary", () => {
    expect(naturalCycleFor("2026-01-05", 25)).toEqual(
      range("2025-12-25", "2026-01-24"),
    );
    expect(naturalCycleFor("2025-12-30", 25)).toEqual(
      range("2025-12-25", "2026-01-24"),
    );
  });

  it("handles month lengths 28–31 with a clamped start day", () => {
    // Start day 31: 31 Jan, 28 Feb, 31 Mar, 30 Apr.
    expect(naturalCycleFor("2025-02-10", 31)).toEqual(
      range("2025-01-31", "2025-02-27"),
    );
    expect(naturalCycleFor("2025-03-10", 31)).toEqual(
      range("2025-02-28", "2025-03-30"),
    );
    expect(naturalCycleFor("2025-04-10", 31)).toEqual(
      range("2025-03-31", "2025-04-29"),
    );
    expect(naturalCycleFor("2025-05-10", 31)).toEqual(
      range("2025-04-30", "2025-05-30"),
    );
    // Leap year: 29 Feb is the start date for 29, 30 and 31.
    expect(naturalCycleFor("2024-03-10", 30)).toEqual(
      range("2024-02-29", "2024-03-29"),
    );
    expect(naturalCycleFor("2024-02-15", 29)).toEqual(
      range("2024-01-29", "2024-02-28"),
    );
    expect(naturalCycleFor("2024-02-29", 29)).toEqual(
      range("2024-02-29", "2024-03-28"),
    );
    // Start day 29 in a non-leap February clamps to the 28th.
    expect(naturalCycleFor("2025-03-01", 29)).toEqual(
      range("2025-02-28", "2025-03-28"),
    );
  });

  it("tiles the calendar with no gaps or overlaps", () => {
    for (const startDay of [1, 15, 25, 28, 29, 30, 31]) {
      let cycle = naturalCycleFor("2023-11-20", startDay);
      for (let i = 0; i < 30; i++) {
        const next = nextCycleAfter(cycle, startDay);
        expect(next).toEqual(naturalCycleFor(next.startDate, startDay));
        expect(cycleLength(next)).toBeGreaterThanOrEqual(28);
        expect(cycleLength(next)).toBeLessThanOrEqual(31);
        cycle = next;
      }
    }
  });
});

describe("cycle helpers", () => {
  const nov = range("2025-10-25", "2025-11-24");

  it("measures length, containment and days elapsed / left", () => {
    expect(cycleLength(nov)).toBe(31);
    expect(cycleContains(nov, "2025-10-25")).toBe(true);
    expect(cycleContains(nov, "2025-11-24")).toBe(true);
    expect(cycleContains(nov, "2025-11-25")).toBe(false);

    expect(daysElapsed(nov, "2025-10-25")).toBe(1);
    expect(daysElapsed(nov, "2025-10-28")).toBe(4);
    expect(daysElapsed(nov, "2025-10-20")).toBe(0);
    expect(daysElapsed(nov, "2025-12-10")).toBe(31);

    expect(daysLeft(nov, "2025-10-25")).toBe(30);
    expect(daysLeft(nov, "2025-11-24")).toBe(0);
    expect(daysLeft(nov, "2025-12-10")).toBe(0);
    expect(daysLeft(nov, "2025-10-01")).toBe(31);
  });

  it("matches entries to cycles by date, so editing a date moves the entry", () => {
    const cycles = [
      range("2025-09-25", "2025-10-24"),
      range("2025-10-25", "2025-11-15"),
      range("2025-11-16", "2025-12-24"),
    ];
    const entry = { date: "2025-10-24" };
    expect(findCycleForDate(cycles, entry.date)).toBe(cycles[0]);

    entry.date = "2025-10-25";
    expect(findCycleForDate(cycles, entry.date)).toBe(cycles[1]);

    entry.date = "2025-11-16";
    expect(findCycleForDate(cycles, entry.date)).toBe(cycles[2]);

    entry.date = "2025-09-01";
    expect(findCycleForDate(cycles, entry.date)).toBeUndefined();
  });
});

describe("planMissingCycles", () => {
  it("creates the cycle containing today on first use", () => {
    expect(planMissingCycles([], 25, "2025-11-16", 3_000_000)).toEqual([
      {
        startDate: "2025-10-25",
        endDate: "2025-11-24",
        budgetPaise: 3_000_000,
      },
    ]);
  });

  it("creates nothing when today is covered", () => {
    expect(
      planMissingCycles([range("2025-10-25", "2025-11-24")], 25, "2025-11-24"),
    ).toEqual([]);
  });

  it("creates the next cycle on the start day, with the default budget", () => {
    expect(
      planMissingCycles(
        [range("2025-10-25", "2025-11-24")],
        25,
        "2025-11-25",
        null,
      ),
    ).toEqual([
      { startDate: "2025-11-25", endDate: "2025-12-24", budgetPaise: null },
    ]);
  });

  it("fills every cycle missed while the app wasn't opened, across a year end", () => {
    const planned = planMissingCycles(
      [range("2025-09-25", "2025-10-24"), range("2025-10-25", "2025-11-24")],
      25,
      "2026-01-30",
    );
    expect(planned.map((c) => [c.startDate, c.endDate])).toEqual([
      ["2025-11-25", "2025-12-24"],
      ["2025-12-25", "2026-01-24"],
      ["2026-01-25", "2026-02-24"],
    ]);
  });

  it("continues from the latest cycle whatever order rows come in", () => {
    const planned = planMissingCycles(
      [range("2025-10-25", "2025-11-24"), range("2025-09-25", "2025-10-24")],
      25,
      "2025-11-30",
    );
    expect(planned).toHaveLength(1);
    expect(planned[0]?.startDate).toBe("2025-11-25");
  });

  it("follows the start day after a cycle that was started early", () => {
    expect(
      planMissingCycles(
        [range("2025-11-16", "2025-12-24")],
        25,
        "2025-12-25",
      ).map((c) => [c.startDate, c.endDate]),
    ).toEqual([["2025-12-25", "2026-01-24"]]);
  });

  it("carries on from a cycle extended by a start-day change", () => {
    // Was the 25th, now the 1st: the current cycle became 25 Oct – 30 Nov.
    const planned = planMissingCycles(
      [range("2025-10-25", "2025-11-30")],
      1,
      "2026-01-03",
    );
    expect(planned.map((c) => [c.startDate, c.endDate])).toEqual([
      ["2025-12-01", "2025-12-31"],
      ["2026-01-01", "2026-01-31"],
    ]);
  });

  it("does nothing if the clock is behind the latest cycle", () => {
    expect(
      planMissingCycles([range("2025-10-25", "2025-11-24")], 25, "2025-10-01"),
    ).toEqual([]);
  });
});

describe("startCycleToday: income came early (current cycle has income)", () => {
  const early = (current: CycleRange, today: string, startDay: number) =>
    startCycleToday({
      current,
      previous: range("2025-01-01", addDaysBefore(current.startDate)),
      today,
      startDay,
      hasIncomeBeforeToday: true,
    });

  it("matches the design: 16 Nov in 25 Oct – 24 Nov", () => {
    expect(early(range("2025-10-25", "2025-11-24"), "2025-11-16", 25)).toEqual({
      mode: "early",
      current: range("2025-10-25", "2025-11-15"),
      started: range("2025-11-16", "2025-12-24"),
    });
  });

  it("works on the cycle's last day (a day early)", () => {
    expect(early(range("2025-10-25", "2025-11-24"), "2025-11-24", 25)).toEqual({
      mode: "early",
      current: range("2025-10-25", "2025-11-23"),
      started: range("2025-11-24", "2025-12-24"),
    });
  });

  it("works the day after the cycle starts", () => {
    expect(early(range("2025-10-25", "2025-11-24"), "2025-10-26", 25)).toEqual({
      mode: "early",
      current: range("2025-10-25", "2025-10-25"),
      started: range("2025-10-26", "2025-12-24"),
    });
  });

  it("crosses the year end", () => {
    expect(early(range("2025-11-25", "2025-12-24"), "2025-12-22", 25)).toEqual({
      mode: "early",
      current: range("2025-11-25", "2025-12-21"),
      started: range("2025-12-22", "2026-01-24"),
    });
  });

  it("respects clamping in February", () => {
    // Start day 31: cycle 31 Jan – 27 Feb, replaced start date 28 Feb, next 31 Mar.
    expect(early(range("2025-01-31", "2025-02-27"), "2025-02-26", 31)).toEqual({
      mode: "early",
      current: range("2025-01-31", "2025-02-25"),
      started: range("2025-02-26", "2025-03-30"),
    });
  });

  it("leaves later cycles on the start day", () => {
    const result = early(range("2025-10-25", "2025-11-24"), "2025-11-16", 25);
    if (result.mode !== "early") throw new Error("expected early");
    expect(nextCycleAfter(result.started, 25)).toEqual(
      range("2025-12-25", "2026-01-24"),
    );
  });
});

describe("startCycleToday: income came late (no income yet)", () => {
  const previous = range("2025-10-30", "2025-11-29");
  const current = range("2025-11-30", "2025-12-29");

  it("gives the days so far to the previous cycle and starts today", () => {
    expect(
      startCycleToday({
        current,
        previous,
        today: "2025-12-03",
        startDay: 30,
        hasIncomeBeforeToday: false,
      }),
    ).toEqual({
      mode: "late",
      previous: range("2025-10-30", "2025-12-02"),
      current: range("2025-12-03", "2025-12-29"),
    });
  });

  it("has no cut-off: works on the cycle's last day too", () => {
    expect(
      startCycleToday({
        current,
        previous,
        today: "2025-12-29",
        startDay: 30,
        hasIncomeBeforeToday: false,
      }),
    ).toEqual({
      mode: "late",
      previous: range("2025-10-30", "2025-12-28"),
      current: range("2025-12-29", "2025-12-29"),
    });
  });

  it("keeps later cycles on the start day", () => {
    const result = startCycleToday({
      current,
      previous,
      today: "2025-12-03",
      startDay: 30,
      hasIncomeBeforeToday: false,
    });
    if (result.mode !== "late") throw new Error("expected late");
    expect(nextCycleAfter(result.current, 30)).toEqual(
      range("2025-12-30", "2026-01-29"),
    );
  });

  it("falls back to early when there's no previous cycle", () => {
    expect(
      startCycleToday({
        current,
        previous: null,
        today: "2025-12-03",
        startDay: 30,
        hasIncomeBeforeToday: false,
      }),
    ).toEqual({
      mode: "early",
      current: range("2025-11-30", "2025-12-02"),
      started: range("2025-12-03", "2026-01-29"),
    });
  });

  it("refuses a previous cycle that doesn't end the day before", () => {
    expect(() =>
      startCycleToday({
        current,
        previous: range("2025-10-30", "2025-11-28"),
        today: "2025-12-03",
        startDay: 30,
        hasIncomeBeforeToday: false,
      }),
    ).toThrow(RangeError);
  });
});

describe("startCycleToday: refusals", () => {
  const nov = range("2025-10-25", "2025-11-24");
  const input = (today: string) => ({
    current: nov,
    today,
    startDay: 25,
    hasIncomeBeforeToday: false,
  });

  it("refuses today outside the cycle or on its first day", () => {
    expect(() => startCycleToday(input("2025-10-25"))).toThrow(RangeError);
    expect(() => startCycleToday(input("2025-11-25"))).toThrow(RangeError);
  });

  it("refuses a bad start day", () => {
    expect(() =>
      startCycleToday({ ...input("2025-11-10"), startDay: 0 }),
    ).toThrow(RangeError);
  });
});

describe("changeCycleStartDay", () => {
  const current = range("2025-10-25", "2025-11-24");
  const today = "2025-11-10";

  it("leaves the cycle alone when the day is unchanged", () => {
    expect(changeCycleStartDay(current, today, 25)).toEqual({
      current,
      next: range("2025-11-25", "2025-12-24"),
    });
  });

  it("extends the cycle to a later day (25th → 28th)", () => {
    expect(changeCycleStartDay(current, today, 28)).toEqual({
      current: range("2025-10-25", "2025-11-27"),
      next: range("2025-11-28", "2025-12-27"),
    });
  });

  it("extends the cycle when the earlier day has already passed (25th → 1st)", () => {
    expect(changeCycleStartDay(current, today, 1)).toEqual({
      current: range("2025-10-25", "2025-11-30"),
      next: range("2025-12-01", "2025-12-31"),
    });
  });

  it("shortens the cycle when the new day is still ahead and closer (25th → 15th)", () => {
    expect(changeCycleStartDay(current, today, 15)).toEqual({
      current: range("2025-10-25", "2025-11-14"),
      next: range("2025-11-15", "2025-12-14"),
    });
  });

  it("never ends the cycle before today (25th → 5th)", () => {
    expect(changeCycleStartDay(current, today, 5)).toEqual({
      current: range("2025-10-25", "2025-12-04"),
      next: range("2025-12-05", "2026-01-04"),
    });
  });

  it("can end the cycle today at the earliest", () => {
    expect(changeCycleStartDay(current, today, 11).current).toEqual(
      range("2025-10-25", "2025-11-10"),
    );
  });

  it("picks the new start date closest to when the next cycle was due", () => {
    // Due 25 Nov. 8 Nov is 17 days early, 8 Dec is 13 days late: 8 Dec wins.
    expect(changeCycleStartDay(current, "2025-11-01", 8).current).toEqual(
      range("2025-10-25", "2025-12-07"),
    );
    // 12 Nov is 13 days early, 12 Dec is 17 days late: 12 Nov wins.
    expect(changeCycleStartDay(current, "2025-11-01", 12).current).toEqual(
      range("2025-10-25", "2025-11-11"),
    );
    // A tie (10 Nov and 10 Dec, 15 days each way) goes to the earlier date.
    expect(changeCycleStartDay(current, "2025-11-01", 10).current).toEqual(
      range("2025-10-25", "2025-11-09"),
    );
  });

  it("keeps a cycle started early aimed at the following start date", () => {
    // Started early on 16 Nov, so the next cycle is due 25 Dec; moving to the 28th
    // extends it to 27 Dec instead of cutting it at 27 Nov.
    expect(
      changeCycleStartDay(range("2025-11-16", "2025-12-24"), "2025-11-20", 28),
    ).toEqual({
      current: range("2025-11-16", "2025-12-27"),
      next: range("2025-12-28", "2026-01-27"),
    });
    // The same day leaves it alone.
    expect(
      changeCycleStartDay(range("2025-11-16", "2025-12-24"), "2025-11-20", 25)
        .current,
    ).toEqual(range("2025-11-16", "2025-12-24"));
  });

  it("handles clamped days and the year end", () => {
    // Start day 31 → 28th in Feb: 31 Jan – 27 Feb already ends before 28 Feb.
    expect(
      changeCycleStartDay(range("2025-01-31", "2025-02-27"), "2025-02-10", 28)
        .current,
    ).toEqual(range("2025-01-31", "2025-02-27"));
    // 25th → 31st across the year end.
    expect(
      changeCycleStartDay(range("2025-11-25", "2025-12-24"), "2025-12-01", 31),
    ).toEqual({
      current: range("2025-11-25", "2025-12-30"),
      next: range("2025-12-31", "2026-01-30"),
    });
  });

  it("refuses a date outside the cycle and a bad start day", () => {
    expect(() => changeCycleStartDay(current, "2025-11-25", 1)).toThrow(
      RangeError,
    );
    expect(() => changeCycleStartDay(current, today, 0)).toThrow(RangeError);
  });

  it("hands planMissingCycles a cycle it can continue on the new day", () => {
    const { current: updated, next } = changeCycleStartDay(current, today, 1);
    const planned = planMissingCycles([updated], 1, next.startDate);
    expect(planned.map((c) => range(c.startDate, c.endDate))).toEqual([next]);
  });
});

describe("previousCycleBefore", () => {
  it("is the regular cycle ending the day before", () => {
    expect(previousCycleBefore(range("2025-10-25", "2025-11-24"), 25)).toEqual(
      range("2025-09-25", "2025-10-24"),
    );
  });

  it("clamps the start day to short months", () => {
    expect(previousCycleBefore(range("2025-03-31", "2025-04-29"), 31)).toEqual(
      range("2025-02-28", "2025-03-30"),
    );
  });

  it("is short when `next` starts off a start date", () => {
    // A cycle started early ("Start new cycle today") on 16 Nov.
    expect(previousCycleBefore(range("2025-11-16", "2025-12-24"), 25)).toEqual(
      range("2025-10-25", "2025-11-15"),
    );
  });
});
