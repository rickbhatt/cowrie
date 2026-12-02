import type { CalendarDate, DateParts } from "@/types";

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const WEEKDAYS_SHORT = [
  "Sun",
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
] as const;

const DAY_MS = 86_400_000;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/** Days in a month; `month` is 1–12. */
export function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

/** Builds a date from parts (`month` 1–12). Throws if the date doesn't exist. */
export function makeDate(
  year: number,
  month: number,
  day: number,
): CalendarDate {
  if (
    !Number.isInteger(year) ||
    year < 1 ||
    year > 9999 ||
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12 ||
    !Number.isInteger(day) ||
    day < 1 ||
    day > daysInMonth(year, month)
  ) {
    throw new RangeError(`Invalid date ${year}-${month}-${day}`);
  }
  return (
    String(year).padStart(4, "0") +
    "-" +
    String(month).padStart(2, "0") +
    "-" +
    String(day).padStart(2, "0")
  );
}

/** True for a real `YYYY-MM-DD` date (no 2025-02-30). */
export function isCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number) as [
    number,
    number,
    number,
  ];
  return (
    year >= 1 &&
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= daysInMonth(year, month)
  );
}

/** Splits a date into parts (`month` 1–12). Throws on anything that isn't a real date. */
export function parseDate(date: CalendarDate): DateParts {
  if (!isCalendarDate(date)) throw new RangeError(`Invalid date "${date}"`);
  return {
    year: Number(date.slice(0, 4)),
    month: Number(date.slice(5, 7)),
    day: Number(date.slice(8, 10)),
  };
}

function toUtcMs(date: CalendarDate): number {
  const { year, month, day } = parseDate(date);
  const d = new Date(0);
  d.setUTCFullYear(year, month - 1, day);
  return d.getTime();
}

function fromUtcMs(ms: number): CalendarDate {
  const d = new Date(ms);
  return makeDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/** Adds (or with a negative `days`, subtracts) whole days. */
export function addDays(date: CalendarDate, days: number): CalendarDate {
  if (!Number.isInteger(days))
    throw new RangeError(`Expected whole days, got ${days}`);
  return fromUtcMs(toUtcMs(date) + days * DAY_MS);
}

/** Whole days from `from` to `to`: 0 for the same date, negative if `to` is earlier. */
export function daysBetween(from: CalendarDate, to: CalendarDate): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / DAY_MS);
}

export function compareDates(a: CalendarDate, b: CalendarDate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** The local calendar date of a moment (the device's time zone). Defaults to now. */
export function toCalendarDate(moment: Date = new Date()): CalendarDate {
  return makeDate(
    moment.getFullYear(),
    moment.getMonth() + 1,
    moment.getDate(),
  );
}

/**
 * A local `Date` on that calendar day (at noon, clear of DST shifts), for native date
 * pickers. `toCalendarDate` turns the picked moment back into a date.
 */
export function fromCalendarDate(date: CalendarDate): Date {
  const { year, month, day } = parseDate(date);
  return new Date(year, month - 1, day, 12);
}

/** "25 Oct". */
export function formatDayMonth(date: CalendarDate): string {
  const { month, day } = parseDate(date);
  return `${day} ${MONTHS_SHORT[month - 1]}`;
}

/** "Jun 2027": a goal card's target month and projected finish months. */
export function formatMonthYear(date: CalendarDate): string {
  const { year, month } = parseDate(date);
  return `${MONTHS_SHORT[month - 1]} ${year}`;
}

/** "27 Jun 2027": a goal's target date in the goal sheet. */
export function formatDayMonthYear(date: CalendarDate): string {
  const { year } = parseDate(date);
  return `${formatDayMonth(date)} ${year}`;
}

/** "25 Oct – 24 Nov", the label the design uses for a cycle. */
export function formatDateRange(
  start: CalendarDate,
  end: CalendarDate,
): string {
  return `${formatDayMonth(start)} – ${formatDayMonth(end)}`;
}

/** "Today", "Yesterday" or "14 Nov": the day label on entry rows. */
export function formatRelativeDay(
  date: CalendarDate,
  today: CalendarDate,
): string {
  if (date === today) return "Today";
  if (date === addDays(today, -1)) return "Yesterday";
  return formatDayMonth(date);
}

/**
 * A cycle's months: "Sep–Oct", or "Nov" when it starts and ends in the same month (cycle
 * start day 1). The trend chart's x labels.
 */
export function formatMonthSpan(
  start: CalendarDate,
  end: CalendarDate,
): string {
  const from = MONTHS_SHORT[parseDate(start).month - 1];
  const to = MONTHS_SHORT[parseDate(end).month - 1];
  return from === to ? from : `${from}–${to}`;
}

/**
 * Axis labels for a run of cycles (trend charts): each cycle's months ("Jul", "Sep–Oct"),
 * unless two would read the same (two cycles in one month, e.g. after an end date was moved);
 * then every cycle is named by its start date ("1 Nov", "21 Nov"), so the axis stays one style.
 */
export function cycleAxisLabels(
  cycles: readonly { startDate: CalendarDate; endDate: CalendarDate }[],
): string[] {
  const months = cycles.map((c) => formatMonthSpan(c.startDate, c.endDate));
  return new Set(months).size === months.length
    ? months
    : cycles.map((c) => formatDayMonth(c.startDate));
}

/** "Fri, 14 Nov". */
export function formatWeekdayDayMonth(date: CalendarDate): string {
  const weekday = WEEKDAYS_SHORT[new Date(toUtcMs(date)).getUTCDay()];
  return `${weekday}, ${formatDayMonth(date)}`;
}

/** "Today", "Yesterday" or "Fri, 14 Nov": the day headings of the Expenses list. */
export function formatDayHeading(
  date: CalendarDate,
  today: CalendarDate,
): string {
  const relative = formatRelativeDay(date, today);
  return relative === formatDayMonth(date)
    ? formatWeekdayDayMonth(date)
    : relative;
}

/**
 * The entry sheets' date field: "Today · Sun, 22 Nov", "Yesterday · Sat, 21 Nov", or
 * "Fri, 14 Nov" for older days.
 */
export function formatEntryDate(
  date: CalendarDate,
  today: CalendarDate,
): string {
  const heading = formatDayHeading(date, today);
  const full = formatWeekdayDayMonth(date);
  return heading === full ? full : `${heading} · ${full}`;
}

/** A day of the month with its suffix: 1 → "1st", 22 → "22nd", 11 → "11th". */
export function formatOrdinalDay(day: number): string {
  const lastTwo = day % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${day}th`;
  const suffix = ["th", "st", "nd", "rd"][day % 10] ?? "th";
  return `${day}${suffix}`;
}

/** A moment's local clock time: "9:05 am", "12:30 pm". */
export function formatClockTime(moment: Date): string {
  const hours = moment.getHours();
  const minutes = String(moment.getMinutes()).padStart(2, "0");
  return `${hours % 12 || 12}:${minutes} ${hours < 12 ? "am" : "pm"}`;
}
