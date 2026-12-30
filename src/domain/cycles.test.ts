import type { CycleRange, Period } from "@/types";

import {
  calendarMonthDay,
  changeCycleEnd,
  changePeriodEnd,
  cycleRepeat,
  cycleContains,
  cycleLength,
  daysElapsed,
  defaultFirstCycle,
  defaultFirstCycleEnd,
  daysLeft,
  findCycleForDate,
  firstCycleFromPeriod,
  isCycleStartDate,
  isCycleStartDay,
  naturalCycleFor,
  nextCycleAfter,
  nextCycleStartDate,
  previousCycleBefore,
  planFirstCycle,
  planMissingCycles,
  cycleStartDateIn,
  cycleStartDateOnOrBefore,
} from "./cycles";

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
  it("creates nothing before the first cycle is picked", () => {
    expect(planMissingCycles([], 25, "2025-11-16", 3_000_000)).toEqual([]);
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

  it("repeats a range that isn't a calendar month as the same number of days", () => {
    // 16 Nov – 24 Dec is 39 days.
    expect(
      planMissingCycles(
        [range("2025-11-16", "2025-12-24")],
        25,
        "2026-03-01",
      ).map((c) => [c.startDate, c.endDate]),
    ).toEqual([
      ["2025-12-25", "2026-02-01"],
      ["2026-02-02", "2026-03-12"],
    ]);
  });

  it("repeats a 50-day cycle as 50 days", () => {
    const planned = planMissingCycles(
      [range("2025-11-01", "2025-12-20")],
      1,
      "2025-12-21",
    );
    expect(planned.map((c) => cycleLength(c))).toEqual([50]);
  });

  it("brings a 31st start back after short months", () => {
    const planned = planMissingCycles(
      [range("2025-01-31", "2025-02-27")],
      31,
      "2025-06-01",
    );
    expect(planned.map((c) => [c.startDate, c.endDate])).toEqual([
      ["2025-02-28", "2025-03-30"],
      ["2025-03-31", "2025-04-29"],
      ["2025-04-30", "2025-05-30"],
      ["2025-05-31", "2025-06-29"],
    ]);
  });

  it("does nothing if the clock is behind the latest cycle", () => {
    expect(
      planMissingCycles([range("2025-10-25", "2025-11-24")], 25, "2025-10-01"),
    ).toEqual([]);
  });
});

describe("defaultFirstCycle", () => {
  it("runs a calendar month from today", () => {
    expect(defaultFirstCycle("2026-11-22")).toEqual(
      range("2026-11-22", "2026-12-21"),
    );
    expect(defaultFirstCycle("2026-12-14")).toEqual(
      range("2026-12-14", "2027-01-13"),
    );
  });

  it("clamps a start on the 29th–31st to short months", () => {
    expect(defaultFirstCycle("2027-01-31")).toEqual(
      range("2027-01-31", "2027-02-27"),
    );
    expect(defaultFirstCycle("2026-10-31")).toEqual(
      range("2026-10-31", "2026-11-29"),
    );
  });
});

describe("defaultFirstCycleEnd", () => {
  it("is a calendar month from the start", () => {
    expect(defaultFirstCycleEnd("2026-11-14", "2026-11-22")).toBe("2026-12-13");
    expect(defaultFirstCycleEnd("2026-11-22", "2026-11-22")).toBe("2026-12-21");
  });

  it("is today when that month is already over", () => {
    expect(defaultFirstCycleEnd("2026-09-01", "2026-11-22")).toBe("2026-11-22");
    // The month ends today: still a month.
    expect(defaultFirstCycleEnd("2026-10-23", "2026-11-22")).toBe("2026-11-22");
  });
});

describe("planFirstCycle", () => {
  it("repeats a calendar month monthly from its start's day", () => {
    expect(
      planFirstCycle(range("2026-11-14", "2026-12-13"), "2026-11-22", 1),
    ).toEqual({
      cycle: range("2026-11-14", "2026-12-13"),
      repeat: { kind: "monthly", monthDay: 14 },
      monthDay: 14,
    });
  });

  it("keeps a 31st start's day through short months", () => {
    const first = planFirstCycle(
      range("2027-01-31", "2027-02-27"),
      "2027-02-01",
      1,
    );
    expect(first.monthDay).toBe(31);
    expect(
      planMissingCycles([first.cycle], first.monthDay, "2027-04-01").map((c) =>
        range(c.startDate, c.endDate),
      ),
    ).toEqual([
      range("2027-02-28", "2027-03-30"),
      range("2027-03-31", "2027-04-29"),
    ]);
  });

  it("repeats any other range with the same number of days", () => {
    const first = planFirstCycle(
      range("2026-11-10", "2026-12-24"),
      "2026-11-22",
      1,
    );
    expect(first.repeat).toEqual({ kind: "days", days: 45 });
    expect(first.monthDay).toBe(1);
    expect(
      planMissingCycles([first.cycle], first.monthDay, "2026-12-25").map((c) =>
        range(c.startDate, c.endDate),
      ),
    ).toEqual([range("2026-12-25", "2027-02-07")]);
  });

  it("allows a one-day cycle that is today", () => {
    expect(
      planFirstCycle(range("2026-11-22", "2026-11-22"), "2026-11-22", 1).repeat,
    ).toEqual({ kind: "days", days: 1 });
  });

  it("refuses a range that doesn't contain today", () => {
    expect(() =>
      planFirstCycle(range("2026-11-23", "2026-12-22"), "2026-11-22", 1),
    ).toThrow(RangeError);
    expect(() =>
      planFirstCycle(range("2026-10-01", "2026-11-21"), "2026-11-22", 1),
    ).toThrow(RangeError);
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
    // A cycle that was ended early on 15 Nov.
    expect(previousCycleBefore(range("2025-11-16", "2025-12-24"), 25)).toEqual(
      range("2025-10-25", "2025-11-15"),
    );
  });
});

describe("calendarMonthDay / cycleRepeat", () => {
  it("recognises a calendar month from the start's day", () => {
    expect(calendarMonthDay(range("2025-11-14", "2025-12-13"), 1)).toBe(14);
    expect(calendarMonthDay(range("2025-11-01", "2025-11-30"), 1)).toBe(1);
    expect(calendarMonthDay(range("2025-12-14", "2026-01-13"), 14)).toBe(14);
  });

  it("uses the ledger's day for clamped months", () => {
    expect(calendarMonthDay(range("2025-02-28", "2025-03-30"), 31)).toBe(31);
    expect(calendarMonthDay(range("2025-02-28", "2025-03-27"), 31)).toBe(28);
    expect(calendarMonthDay(range("2025-01-31", "2025-02-27"), 31)).toBe(31);
    expect(calendarMonthDay(range("2024-01-30", "2024-02-28"), 30)).toBe(30);
  });

  it("finds a month-end day for a range starting on a month's last day", () => {
    // Picked with no history: 28 Feb – 30 Mar is the 31st's month.
    expect(calendarMonthDay(range("2025-02-28", "2025-03-30"), 1)).toBe(31);
    expect(calendarMonthDay(range("2025-04-30", "2025-05-29"), 1)).toBe(30);
  });

  it("is null for anything else", () => {
    expect(calendarMonthDay(range("2025-11-14", "2025-12-14"), 14)).toBeNull();
    expect(calendarMonthDay(range("2025-11-14", "2025-12-16"), 14)).toBeNull();
    expect(calendarMonthDay(range("2025-11-14", "2025-11-20"), 14)).toBeNull();
  });

  it("describes how the next cycle repeats", () => {
    expect(cycleRepeat(range("2025-11-14", "2025-12-13"), 14)).toEqual({
      kind: "monthly",
      monthDay: 14,
    });
    expect(cycleRepeat(range("2025-11-14", "2025-12-14"), 14)).toEqual({
      kind: "days",
      days: 31,
    });
    expect(() => cycleRepeat(range("2025-11-14", "2025-12-13"), 0)).toThrow(
      RangeError,
    );
  });
});

describe("nextCycleAfter", () => {
  it("repeats a calendar month, keeping the date", () => {
    expect(nextCycleAfter(range("2025-11-14", "2025-12-13"), 14)).toEqual(
      range("2025-12-14", "2026-01-13"),
    );
  });

  it("repeats any other range with the same number of days", () => {
    // 14 Nov – 16 Dec is 33 days.
    expect(nextCycleAfter(range("2025-11-14", "2025-12-16"), 14)).toEqual(
      range("2025-12-17", "2026-01-18"),
    );
    const fortyFive = range("2025-11-01", "2025-12-15");
    expect(cycleLength(nextCycleAfter(fortyFive, 1))).toBe(45);
  });
});

describe("changeCycleEnd", () => {
  const current = range("2025-11-14", "2025-12-13");

  it("extends the cycle; the next one repeats the longer range", () => {
    expect(changeCycleEnd(current, "2025-11-21", "2025-12-16", 14)).toEqual({
      current: range("2025-11-14", "2025-12-16"),
      next: range("2025-12-17", "2026-01-18"),
      repeat: { kind: "days", days: 33 },
      monthDay: 14,
      endedEarly: false,
    });
  });

  it("trims to a later date; the next one repeats the shorter range", () => {
    const change = changeCycleEnd(current, "2025-11-21", "2025-12-01", 14);
    expect(change.current).toEqual(range("2025-11-14", "2025-12-01"));
    expect(change.next).toEqual(range("2025-12-02", "2025-12-19"));
    expect(change.endedEarly).toBe(false);
  });

  it("moves back to a calendar month and keeps that day", () => {
    const longer = range("2025-11-14", "2025-12-16");
    const change = changeCycleEnd(longer, "2025-11-21", "2025-12-13", 14);
    expect(change.repeat).toEqual({ kind: "monthly", monthDay: 14 });
    expect(change.next).toEqual(range("2025-12-14", "2026-01-13"));
  });

  it("takes the new month day when the new range is a calendar month", () => {
    // A 20-day cycle extended to a full month from the 14th.
    const short = range("2025-11-14", "2025-12-03");
    const change = changeCycleEnd(short, "2025-11-21", "2025-12-13", 3);
    expect(change.monthDay).toBe(14);
    expect(change.next).toEqual(range("2025-12-14", "2026-01-13"));
  });

  it("ending early keeps the length from before: a month from today", () => {
    expect(changeCycleEnd(current, "2025-11-21", "2025-11-20", 14)).toEqual({
      current: range("2025-11-14", "2025-11-20"),
      next: range("2025-11-21", "2025-12-20"),
      repeat: { kind: "monthly", monthDay: 21 },
      monthDay: 21,
      endedEarly: true,
    });
  });

  it("ending early a day-count cycle gives the same number of days from today", () => {
    const fortyFive = range("2025-11-01", "2025-12-15");
    const change = changeCycleEnd(fortyFive, "2025-11-21", "2025-11-20", 1);
    expect(change.next).toEqual(range("2025-11-21", "2026-01-04"));
    expect(change.repeat).toEqual({ kind: "days", days: 45 });
    expect(change.monthDay).toBe(1);
  });

  it("hands planMissingCycles a cycle it continues the same way", () => {
    for (const newEnd of ["2025-12-16", "2025-12-01", "2025-12-13"]) {
      const change = changeCycleEnd(current, "2025-11-21", newEnd, 14);
      const planned = planMissingCycles(
        [change.current],
        change.monthDay,
        change.next.startDate,
      );
      expect(planned.map((c) => range(c.startDate, c.endDate))).toEqual([
        change.next,
      ]);
    }
    const early = changeCycleEnd(current, "2025-11-21", "2025-11-20", 14);
    const after = planMissingCycles(
      [early.current, early.next],
      early.monthDay,
      "2025-12-21",
    );
    expect(after.map((c) => range(c.startDate, c.endDate))).toEqual([
      range("2025-12-21", "2026-01-20"),
    ]);
  });

  it("refuses an end before yesterday, before the start, or outside today's cycle", () => {
    expect(() =>
      changeCycleEnd(current, "2025-11-21", "2025-11-19", 14),
    ).toThrow(RangeError);
    // The cycle starts today: it can't end yesterday.
    expect(() =>
      changeCycleEnd(current, "2025-11-14", "2025-11-13", 14),
    ).toThrow(RangeError);
    expect(() =>
      changeCycleEnd(current, "2025-12-20", "2025-12-25", 14),
    ).toThrow(RangeError);
    expect(() =>
      changeCycleEnd(current, "2025-11-21", "2025-12-16", 0),
    ).toThrow(RangeError);
  });

  it("can end on today", () => {
    const change = changeCycleEnd(current, "2025-11-21", "2025-11-21", 14);
    expect(change.endedEarly).toBe(false);
    expect(change.next).toEqual(range("2025-11-22", "2025-11-29"));
  });
});

describe("periods (Cycles off)", () => {
  const open: Period = { startDate: "2026-12-03", endDate: null };

  it("an open-ended period contains every day from its start", () => {
    expect(cycleContains(open, "2026-12-02")).toBe(false);
    expect(cycleContains(open, "2026-12-03")).toBe(true);
    expect(cycleContains(open, "2030-01-01")).toBe(true);
    expect(daysElapsed(open, "2026-12-02")).toBe(0);
    expect(daysElapsed(open, "2026-12-03")).toBe(1);
    expect(daysElapsed(open, "2027-01-02")).toBe(31);
  });

  describe("changePeriodEnd", () => {
    const trip = range("2026-12-03", "2026-12-09");

    it.each([
      ["extends", "2026-12-20"],
      ["trims", "2026-12-05"],
      ["trims to a single day", "2026-12-03"],
      ["removes the end", null],
    ])("%s", (_, end) => {
      expect(changePeriodEnd(trip, end)).toEqual({
        startDate: "2026-12-03",
        endDate: end,
      });
    });

    it("sets an end on an open-ended period", () => {
      expect(changePeriodEnd(open, "2026-12-09")).toEqual(trip);
    });

    it("refuses an end before the start", () => {
      expect(() => changePeriodEnd(trip, "2026-12-02")).toThrow(RangeError);
    });
  });

  describe("firstCycleFromPeriod", () => {
    it("repeats a calendar month monthly, from its own day", () => {
      expect(
        firstCycleFromPeriod(
          range("2026-11-14", "2026-12-13"),
          "2026-12-01",
          1,
        ),
      ).toEqual({
        cycle: range("2026-11-14", "2026-12-13"),
        repeat: { kind: "monthly", monthDay: 14 },
        monthDay: 14,
      });
    });

    it("repeats any other range by its days, also once it's over", () => {
      expect(
        firstCycleFromPeriod(
          range("2026-12-03", "2026-12-09"),
          "2026-12-30",
          5,
        ),
      ).toEqual({
        cycle: range("2026-12-03", "2026-12-09"),
        repeat: { kind: "days", days: 7 },
        monthDay: 5,
      });
    });

    it("cuts an open-ended period into calendar months from its start", () => {
      expect(firstCycleFromPeriod(open, "2027-03-01", 25)).toEqual({
        cycle: range("2026-12-03", "2027-01-02"),
        repeat: { kind: "monthly", monthDay: 3 },
        monthDay: 3,
      });
      expect(
        firstCycleFromPeriod(
          { startDate: "2027-01-31", endDate: null },
          "2027-01-31",
          1,
        ),
      ).toMatchObject({
        cycle: range("2027-01-31", "2027-02-27"),
        monthDay: 31,
      });
      // The ledger's own day doesn't win over the period's start day.
      expect(
        firstCycleFromPeriod(
          { startDate: "2027-02-28", endDate: null },
          "2027-03-01",
          31,
        ),
      ).toMatchObject({
        cycle: range("2027-02-28", "2027-03-27"),
        monthDay: 28,
      });
    });

    it("refuses a period that hasn't started", () => {
      expect(() => firstCycleFromPeriod(open, "2026-12-02", 1)).toThrow(
        RangeError,
      );
    });
  });
});
