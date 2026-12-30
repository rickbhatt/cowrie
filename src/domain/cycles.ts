/**
 * The cycle engine. A cycle is a date range with both ends included (14 Nov – 13 Dec). The
 * first one is picked by the user on first launch (`planFirstCycle`); each new cycle starts
 * the day after the previous one ends and repeats its range:
 *
 * - A range of exactly one calendar month repeats as a calendar month. A start on the
 *   29th–31st clamps to the month's last day in shorter months and comes back afterwards
 *   (31 Jan – 27 Feb, 28 Feb – 30 Mar, 31 Mar – 29 Apr), so the ledger keeps that day of the
 *   month ("month day") and passes it in.
 * - Any other range repeats with the same number of days.
 *
 * The only way to change cycles is to move the current cycle's end (`changeCycleEnd`).
 * Finished cycles never change. There are never bridge cycles or gaps. Entries belong to a
 * cycle by date only, so moving a boundary moves entries between cycles with no extra work.
 *
 * A ledger with Cycles off has one period instead, with an optional end date (null =
 * open-ended). It never repeats: callers don't plan cycles for it (`planMissingCycles`). It
 * closes on its own once its end passes, and its end can move at any time, also after that
 * (`changePeriodEnd`). Turning Cycles on carries on from it (`firstCycleFromPeriod`).
 *
 * Pure functions: callers pass "today" and the month day.
 */

import type {
  CalendarDate,
  CycleEndChange,
  CycleRange,
  CycleRepeat,
  FirstCycle,
  Paise,
  Period,
  PlannedCycle,
} from "@/types";

import {
  addDays,
  compareDates,
  daysBetween,
  daysInMonth,
  makeDate,
  parseDate,
} from "./dates";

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

/** The calendar-month cycle containing `date` for a month day. */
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

/** The calendar month starting on `startDate`, for a month day it is a start date of. */
function monthFrom(startDate: CalendarDate, monthDay: number): CycleRange {
  return {
    startDate,
    endDate: addDays(nextCycleStartDate(startDate, monthDay), -1),
  };
}

/**
 * The month day a range is exactly one calendar month for, or null if it isn't one.
 * `monthDay` (the ledger's) is tried first, so 28 Feb – 30 Mar reads as the 31st; then the
 * start's own day, and for a start on a month's last day the later days too.
 */
export function calendarMonthDay(
  range: CycleRange,
  monthDay: number,
): number | null {
  const { year, month, day } = parseDate(range.startDate);
  const candidates = [monthDay, day];
  if (day === daysInMonth(year, month)) {
    for (let d = day + 1; d <= MAX_CYCLE_START_DAY; d++) candidates.push(d);
  }
  for (const d of candidates) {
    if (!isCycleStartDay(d) || !isCycleStartDate(range.startDate, d)) continue;
    if (monthFrom(range.startDate, d).endDate === range.endDate) return d;
  }
  return null;
}

/** How the cycle after `range` repeats it. */
export function cycleRepeat(range: CycleRange, monthDay: number): CycleRepeat {
  assertCycleStartDay(monthDay);
  const day = calendarMonthDay(range, monthDay);
  return day === null
    ? { kind: "days", days: cycleLength(range) }
    : { kind: "monthly", monthDay: day };
}

/** A cycle starting on `startDate` that repeats as `repeat` says. */
function cycleFrom(startDate: CalendarDate, repeat: CycleRepeat): CycleRange {
  return repeat.kind === "monthly"
    ? monthFrom(startDate, repeat.monthDay)
    : { startDate, endDate: addDays(startDate, repeat.days - 1) };
}

/**
 * The cycle after `previous`: starts the next day and repeats its range (a calendar month,
 * or the same number of days).
 */
export function nextCycleAfter(
  previous: CycleRange,
  monthDay: number,
): CycleRange {
  return cycleFrom(
    addDays(previous.endDate, 1),
    cycleRepeat(previous, monthDay),
  );
}

/**
 * The cycle before `next`: ends the day before it starts and begins on the start date on or
 * before that day. Used to back-fill earlier cycles (dev sample history).
 */
export function previousCycleBefore(
  next: Pick<CycleRange, "startDate">,
  startDay: number,
): CycleRange {
  const endDate = addDays(next.startDate, -1);
  return { startDate: cycleStartDateOnOrBefore(endDate, startDay), endDate };
}

/** Days in a cycle, counting both ends. */
export function cycleLength(cycle: CycleRange): number {
  return daysBetween(cycle.startDate, cycle.endDate) + 1;
}

/** True if a date falls in a cycle or period. An open-ended period has no last day. */
export function cycleContains(cycle: Period, date: CalendarDate): boolean {
  return (
    cycle.startDate <= date && (cycle.endDate === null || date <= cycle.endDate)
  );
}

/** The cycle a date falls in, if any. This is how entries are matched to cycles. */
export function findCycleForDate<T extends CycleRange>(
  cycles: readonly T[],
  date: CalendarDate,
): T | undefined {
  return cycles.find((cycle) => cycleContains(cycle, date));
}

/** Days elapsed in a cycle as of `today`, counting today (day 1 is the start date). */
export function daysElapsed(cycle: Period, today: CalendarDate): number {
  if (today < cycle.startDate) return 0;
  const { startDate, endDate } = cycle;
  if (endDate !== null && today > endDate) {
    return cycleLength({ startDate, endDate });
  }
  return daysBetween(startDate, today) + 1;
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
 * The cycle rows to create so that `today` is covered: every cycle from the day after the
 * latest one ends up to the one containing today, each repeating the range before it (none
 * if today is already covered). With no cycles yet there's nothing to continue: the first
 * one is the user's pick (`planFirstCycle`). New cycles get `defaultBudgetPaise`.
 */
export function planMissingCycles(
  existing: readonly CycleRange[],
  startDay: number,
  today: CalendarDate,
  defaultBudgetPaise: Paise | null = null,
): PlannedCycle[] {
  assertCycleStartDay(startDay);
  let last: CycleRange | undefined = latest(existing);
  if (!last) return [];

  const planned: PlannedCycle[] = [];
  while (last.endDate < today) {
    last = nextCycleAfter(last, startDay);
    planned.push({ ...last, budgetPaise: defaultBudgetPaise });
  }
  return planned;
}

/**
 * The first cycle's suggested range: from today to the day before the same day next month
 * (22 Nov – 21 Dec; 31 Jan – 27 Feb).
 */
export function defaultFirstCycle(today: CalendarDate): CycleRange {
  return naturalCycleFor(today, parseDate(today).day);
}

/**
 * The first cycle's suggested end for a start: a calendar month from it, or today when that
 * month is already over (a start long ago), so the cycle still contains today.
 */
export function defaultFirstCycleEnd(
  startDate: CalendarDate,
  today: CalendarDate,
): CalendarDate {
  const { endDate } = naturalCycleFor(startDate, parseDate(startDate).day);
  return endDate < today ? today : endDate;
}

/**
 * The first cycle, as the user picked it on first launch. It must contain today: the start
 * can be in the past (income already arrived), the end today or later. Throws a RangeError
 * otherwise. A one-calendar-month range repeats monthly from its start's day; any other
 * range repeats with the same number of days.
 */
export function planFirstCycle(
  range: CycleRange,
  today: CalendarDate,
  monthDay: number,
): FirstCycle {
  assertCycleStartDay(monthDay);
  if (range.startDate > today) {
    throw new RangeError(
      `The first cycle can't start after today (${range.startDate} > ${today})`,
    );
  }
  if (range.endDate < today) {
    throw new RangeError(
      `The first cycle can't end before today (${range.endDate} < ${today})`,
    );
  }
  const cycle = { startDate: range.startDate, endDate: range.endDate };
  const repeat = cycleRepeat(cycle, monthDay);
  return {
    cycle,
    repeat,
    monthDay: repeat.kind === "monthly" ? repeat.monthDay : monthDay,
  };
}

/**
 * Moves the end of the current cycle (the one containing today). Finished cycles never
 * change, so this is the only way to change cycles. The new end can be yesterday at the
 * earliest (never before the cycle's start), so today always has a cycle:
 *
 * - Ending yesterday ("ending early", e.g. income came early): the next cycle starts today
 *   and repeats the range from before: 14 Nov – 13 Dec ended on 20 Nov gives 21 Nov –
 *   20 Dec, now monthly from the 21st; a 45-day cycle gives 45 days from today.
 * - Any other end: the next cycle repeats the new range. 14 Nov – 13 Dec moved to 16 Dec
 *   (33 days) is followed by 17 Dec – 18 Jan.
 *
 * Throws if today isn't in `current` or the end is too early.
 */
export function changeCycleEnd(
  current: CycleRange,
  today: CalendarDate,
  newEnd: CalendarDate,
  monthDay: number,
): CycleEndChange {
  assertCycleStartDay(monthDay);
  if (!cycleContains(current, today)) {
    throw new RangeError(
      `${today} is not in the cycle ${current.startDate} – ${current.endDate}`,
    );
  }
  const yesterday = addDays(today, -1);
  if (newEnd < yesterday || newEnd < current.startDate) {
    throw new RangeError(
      `The cycle can't end on ${newEnd}: the earliest end is ${current.startDate > yesterday ? current.startDate : yesterday}`,
    );
  }
  const updated = { startDate: current.startDate, endDate: newEnd };

  if (newEnd === yesterday) {
    const before = cycleRepeat(current, monthDay);
    const repeat: CycleRepeat =
      before.kind === "monthly"
        ? { kind: "monthly", monthDay: parseDate(today).day }
        : before;
    return {
      current: updated,
      next: cycleFrom(today, repeat),
      repeat,
      monthDay: repeat.kind === "monthly" ? repeat.monthDay : monthDay,
      endedEarly: true,
    };
  }

  const repeat = cycleRepeat(updated, monthDay);
  return {
    current: updated,
    next: cycleFrom(addDays(newEnd, 1), repeat),
    repeat,
    monthDay: repeat.kind === "monthly" ? repeat.monthDay : monthDay,
    endedEarly: false,
  };
}

/**
 * Moves the end of a period (Cycles off), or removes it with null. Any end from its start on
 * is fine, also once the period is over: an end of today or later reopens it.
 * Throws a RangeError for an end before the start.
 */
export function changePeriodEnd(
  period: Period,
  newEnd: CalendarDate | null,
): Period {
  if (newEnd !== null && newEnd < period.startDate) {
    throw new RangeError(
      `The period can't end before it starts (${newEnd} < ${period.startDate})`,
    );
  }
  return { startDate: period.startDate, endDate: newEnd };
}

/**
 * Turning Cycles on: the period becomes the first cycle and the next ones repeat its range,
 * from the day after it ends (`planMissingCycles` adds those up to today). An open-ended
 * period has no range to repeat, so it's cut into calendar months from its start. Throws a
 * RangeError for a period that hasn't started: today must have a cycle.
 */
export function firstCycleFromPeriod(
  period: Period,
  today: CalendarDate,
  monthDay: number,
): FirstCycle {
  assertCycleStartDay(monthDay);
  const { startDate, endDate } = period;
  if (startDate > today) {
    throw new RangeError(
      `Cycles can't start before the period does (${startDate} > ${today})`,
    );
  }
  const cycle =
    endDate === null
      ? monthFrom(startDate, parseDate(startDate).day)
      : { startDate, endDate };
  // An open-ended period repeats from its own start day, whatever the ledger had before.
  const repeat = cycleRepeat(
    cycle,
    endDate === null ? parseDate(startDate).day : monthDay,
  );
  return {
    cycle,
    repeat,
    monthDay: repeat.kind === "monthly" ? repeat.monthDay : monthDay,
  };
}
