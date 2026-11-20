/**
 * The cycle engine. A cycle runs from the cycle start day to the day before the next one,
 * both dates inclusive (25 Oct – 24 Nov). A start day of 29–31 clamps to the month's last
 * day. The start day is whenever the user's main income usually arrives; the app doesn't
 * assume it's a salary.
 *
 * Cycles are stored as rows and created on demand: each new cycle starts the day after the
 * previous one ends and runs to the day before the next start date. Changing the start day
 * or starting a cycle today moves cycle boundaries; there are never bridge cycles. Entries
 * belong to a cycle by date only, so moving a boundary (or editing an entry's date) moves
 * entries between cycles with no extra work.
 *
 * Pure functions: callers pass "today" and the start day.
 */

import {
  addDays,
  compareDates,
  daysBetween,
  daysInMonth,
  makeDate,
  parseDate,
  type CalendarDate,
} from "./dates";
import type { Paise } from "./money";

export type CycleRange = { startDate: CalendarDate; endDate: CalendarDate };

/** A cycle row to create: its dates plus the budget carried into it (null = none). */
export type PlannedCycle = CycleRange & { budgetPaise: Paise | null };

export const MIN_CYCLE_START_DAY = 1;
export const MAX_CYCLE_START_DAY = 31;

export function isCycleStartDay(day: number): boolean {
  return (
    Number.isInteger(day) &&
    day >= MIN_CYCLE_START_DAY &&
    day <= MAX_CYCLE_START_DAY
  );
}

function assertCycleStartDay(day: number): void {
  if (!isCycleStartDay(day))
    throw new RangeError(`Cycle start day must be 1–31, got ${day}`);
}

/** The cycle start date in a month (`month` 1–12): the start day, clamped to the month's end. */
export function cycleStartDateIn(
  year: number,
  month: number,
  startDay: number,
): CalendarDate {
  assertCycleStartDay(startDay);
  return makeDate(year, month, Math.min(startDay, daysInMonth(year, month)));
}

function shiftMonth(year: number, month: number, by: number): [number, number] {
  const index = year * 12 + (month - 1) + by;
  return [Math.floor(index / 12), (index % 12) + 1];
}

/** The first cycle start date strictly after `date`. */
export function nextCycleStartDate(
  date: CalendarDate,
  startDay: number,
): CalendarDate {
  const { year, month } = parseDate(date);
  const sameMonth = cycleStartDateIn(year, month, startDay);
  if (sameMonth > date) return sameMonth;
  const [y, m] = shiftMonth(year, month, 1);
  return cycleStartDateIn(y, m, startDay);
}

/** The latest cycle start date on or before `date`. */
export function cycleStartDateOnOrBefore(
  date: CalendarDate,
  startDay: number,
): CalendarDate {
  const { year, month } = parseDate(date);
  const sameMonth = cycleStartDateIn(year, month, startDay);
  if (sameMonth <= date) return sameMonth;
  const [y, m] = shiftMonth(year, month, -1);
  return cycleStartDateIn(y, m, startDay);
}

/** True if `date` is a cycle start date for `startDay` (31 → 30 Apr, 28/29 Feb). */
export function isCycleStartDate(
  date: CalendarDate,
  startDay: number,
): boolean {
  return cycleStartDateOnOrBefore(date, startDay) === date;
}

/** The regular cycle containing `date`, from the start day alone (no stored rows). */
export function naturalCycleFor(
  date: CalendarDate,
  startDay: number,
): CycleRange {
  const startDate = cycleStartDateOnOrBefore(date, startDay);
  return {
    startDate,
    endDate: addDays(nextCycleStartDate(startDate, startDay), -1),
  };
}

/**
 * The cycle after `previous`: starts the next day and ends the day before the next start
 * date. `previous` normally ends the day before a start date (`changeCycleStartDay` keeps
 * it that way), so this is a full cycle.
 */
export function nextCycleAfter(
  previous: CycleRange,
  startDay: number,
): CycleRange {
  const startDate = addDays(previous.endDate, 1);
  return {
    startDate,
    endDate: addDays(nextCycleStartDate(startDate, startDay), -1),
  };
}

/**
 * The cycle before `next`: ends the day before it starts and begins on the start date on or
 * before that day. Used to back-fill earlier cycles (dev sample history).
 */
export function previousCycleBefore(
  next: CycleRange,
  startDay: number,
): CycleRange {
  const endDate = addDays(next.startDate, -1);
  return { startDate: cycleStartDateOnOrBefore(endDate, startDay), endDate };
}

/** Days in a cycle, counting both ends. */
export function cycleLength(cycle: CycleRange): number {
  return daysBetween(cycle.startDate, cycle.endDate) + 1;
}

export function cycleContains(cycle: CycleRange, date: CalendarDate): boolean {
  return cycle.startDate <= date && date <= cycle.endDate;
}

/** The cycle a date falls in, if any. This is how entries are matched to cycles. */
export function findCycleForDate<T extends CycleRange>(
  cycles: readonly T[],
  date: CalendarDate,
): T | undefined {
  return cycles.find((cycle) => cycleContains(cycle, date));
}

/** Days elapsed in a cycle as of `today`, counting today (day 1 is the start date). */
export function daysElapsed(cycle: CycleRange, today: CalendarDate): number {
  if (today < cycle.startDate) return 0;
  if (today > cycle.endDate) return cycleLength(cycle);
  return daysBetween(cycle.startDate, today) + 1;
}

/** Days left after today (0 on the last day and once the cycle is over). */
export function daysLeft(cycle: CycleRange, today: CalendarDate): number {
  if (today < cycle.startDate) return cycleLength(cycle);
  return Math.max(0, daysBetween(today, cycle.endDate));
}

function latest<T extends CycleRange>(cycles: readonly T[]): T | undefined {
  let last: T | undefined;
  for (const cycle of cycles) {
    if (!last || compareDates(cycle.startDate, last.startDate) > 0)
      last = cycle;
  }
  return last;
}

/**
 * The cycle rows to create so that `today` is covered. With no cycles yet, that's the
 * regular cycle containing today. Otherwise it's every cycle from the day after the latest
 * one ends up to the one containing today (none if today is already covered). New cycles
 * get `defaultBudgetPaise`.
 */
export function planMissingCycles(
  existing: readonly CycleRange[],
  startDay: number,
  today: CalendarDate,
  defaultBudgetPaise: Paise | null = null,
): PlannedCycle[] {
  assertCycleStartDay(startDay);
  const withBudget = (range: CycleRange): PlannedCycle => ({
    ...range,
    budgetPaise: defaultBudgetPaise,
  });

  let last: CycleRange | undefined = latest(existing);
  if (!last) return [withBudget(naturalCycleFor(today, startDay))];

  const planned: PlannedCycle[] = [];
  while (last.endDate < today) {
    last = nextCycleAfter(last, startDay);
    planned.push(withBudget(last));
  }
  return planned;
}

export type StartCycleTodayInput = {
  /** The cycle containing today. */
  current: CycleRange;
  /** The cycle right before it, if there is one. */
  previous?: CycleRange | null;
  today: CalendarDate;
  startDay: number;
  /** Whether the current cycle has income dated before today. */
  hasIncomeBeforeToday: boolean;
};

export type StartCycleToday =
  | {
      /**
       * The income arrived early. The current cycle already has its own income, so it
       * ends yesterday (update its row) and a new cycle starts today (insert a row).
       */
      mode: "early";
      current: CycleRange;
      started: CycleRange;
    }
  | {
      /**
       * The income arrived late. The days before today were still running on the previous
       * income, so the previous cycle extends to yesterday and the current cycle starts
       * today. Both rows are updated; no row is added.
       */
      mode: "late";
      previous: CycleRange;
      current: CycleRange;
    };

/**
 * "Start new cycle today": a cycle starts today, whenever the income actually arrived.
 *
 * - The current cycle has income before today (early): the current cycle ends yesterday
 *   and a new one runs from today. The new cycle stands in for the start date the current
 *   one was running up to, so it ends the day before the start date after that one: on
 *   16 Nov in 25 Oct – 24 Nov the result is 25 Oct – 15 Nov and 16 Nov – 24 Dec.
 * - It has none (late): the previous cycle takes the days before today and the current
 *   cycle starts today, keeping its end: on 3 Dec in 30 Nov – 29 Dec the result is
 *   previous … – 2 Dec and 3 Dec – 29 Dec. With no previous cycle this falls back to early.
 *
 * There's no cut-off on how late or early: the user's income may not be regular.
 * Throws if today isn't in the current cycle, or is already its first day.
 */
export function startCycleToday({
  current,
  previous,
  today,
  startDay,
  hasIncomeBeforeToday,
}: StartCycleTodayInput): StartCycleToday {
  assertCycleStartDay(startDay);
  if (!cycleContains(current, today)) {
    throw new RangeError(
      `${today} is not in the cycle ${current.startDate} – ${current.endDate}`,
    );
  }
  if (today === current.startDate) {
    throw new RangeError("The current cycle already starts today");
  }
  const yesterday = addDays(today, -1);

  if (!hasIncomeBeforeToday && previous) {
    if (addDays(previous.endDate, 1) !== current.startDate) {
      throw new RangeError(
        "The previous cycle must end the day before the current one",
      );
    }
    return {
      mode: "late",
      previous: { startDate: previous.startDate, endDate: yesterday },
      current: { startDate: today, endDate: current.endDate },
    };
  }

  const replacedStartDate = addDays(current.endDate, 1);
  return {
    mode: "early",
    current: { startDate: current.startDate, endDate: yesterday },
    started: {
      startDate: today,
      endDate: addDays(nextCycleStartDate(replacedStartDate, startDay), -1),
    },
  };
}

export type CycleStartDayChange = {
  /** The current cycle with its new end date (same start). */
  current: CycleRange;
  /** The first cycle on the new start day. */
  next: CycleRange;
};

/**
 * Changing the cycle start day moves the end of the running cycle so the next one starts
 * on the new day. No bridge cycle, and finished cycles never change.
 *
 * The next cycle was due the day after the current one ends. The new start date closest
 * to that (and after today, so the cycle never ends in the past) starts the next cycle; on
 * a tie the earlier one wins. On 10 Nov in 25 Oct – 24 Nov: the 28th gives
 * 25 Oct – 27 Nov, the 1st gives 25 Oct – 30 Nov, the 15th gives 25 Oct – 14 Nov. The same
 * day leaves the cycle as it is, including one started early.
 *
 * The caller stores the new end date and the new start day; `planMissingCycles` then
 * carries on from it.
 */
export function changeCycleStartDay(
  current: CycleRange,
  today: CalendarDate,
  newStartDay: number,
): CycleStartDayChange {
  assertCycleStartDay(newStartDay);
  if (!cycleContains(current, today)) {
    throw new RangeError(
      `${today} is not in the cycle ${current.startDate} – ${current.endDate}`,
    );
  }
  const due = addDays(current.endDate, 1);
  const before = cycleStartDateOnOrBefore(due, newStartDay);
  const after = nextCycleStartDate(due, newStartDay); // always after today
  const nextStart =
    before > today && daysBetween(before, due) <= daysBetween(due, after)
      ? before
      : after;

  const updated = {
    startDate: current.startDate,
    endDate: addDays(nextStart, -1),
  };
  return { current: updated, next: nextCycleAfter(updated, newStartDay) };
}
