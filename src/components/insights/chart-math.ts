/*
 * Geometry for the Insights charts, as pure functions so it's unit-tested apart from the
 * SVG and views that draw it.
 */
import { formatDayMonth, type CalendarDate } from "@/domain/dates";

export type DonutSegment = {
  /** Visible arc length (the gap between segments already taken off). */
  length: number;
  /** Where the arc starts along the circle, from 12 o'clock clockwise. */
  start: number;
};

/**
 * Arcs for the category donut. Each amount takes its share of `base` (all spending, or the
 * income for "% of income"; never less than the amounts' total, so overspending fills the
 * ring and no more). Each arc gives up `gap` to the next, but never shrinks below 0.5.
 */
export function donutSegments(
  amounts: readonly number[],
  base: number,
  circumference: number,
  gap = 2.5,
): DonutSegment[] {
  const total = amounts.reduce((sum, a) => sum + a, 0);
  const whole = Math.max(base, total);
  if (whole <= 0) return [];
  let start = 0;
  return amounts.map((amount) => {
    const full = (amount / whole) * circumference;
    const segment = { length: Math.max(full - gap, 0.5), start };
    start += full;
    return segment;
  });
}

/**
 * Donut segments part-way (`mix`, 0–1) from one basis to the other, for the % toggle. A side
 * without segments (no income) counts as every segment shrunk to nothing at the top.
 */
export function mixSegments(
  from: readonly DonutSegment[],
  to: readonly DonutSegment[],
  mix: number,
  count: number,
): DonutSegment[] {
  const none: DonutSegment = { start: 0, length: 0 };
  const result: DonutSegment[] = [];
  for (let i = 0; i < count; i++) {
    const a = from[i] ?? none;
    const b = to[i] ?? none;
    result.push({
      start: a.start + (b.start - a.start) * mix,
      length: a.length + (b.length - a.length) * mix,
    });
  }
  return result;
}

/** How much of a segment shows once the sweep has reached `reach` round the ring. */
export function sweptLength(segment: DonutSegment, reach: number): number {
  return Math.min(segment.length, Math.max(0, reach - segment.start));
}

/**
 * The top of the daily bar chart's scale. One day far above the rest (rent day) would
 * flatten every other bar, so when the largest day is more than twice the next one the
 * scale stops 10% above that next day: the other days stay in proportion to each other and
 * the outlier's bar reaches the top (its amount is labelled). `floor` keeps the projection's
 * bars (at the daily average) inside the chart.
 */
export function dailyScaleTop(amounts: readonly number[], floor = 0): number {
  const sorted = [...amounts].sort((a, b) => b - a);
  const [largest = 0, second = 0] = sorted;
  const top = second > 0 && largest > second * 2 ? second * 1.1 : largest;
  return Math.max(top, floor, 1);
}

export type AxisLabel = {
  /** 0-based day of the cycle the label sits under. */
  index: number;
  label: string;
  align: "start" | "center" | "end";
};

/**
 * The daily chart's x labels: first and last day, "Today" under today while running (unless
 * it's too close to either end to fit), and a middle date when there's room for one.
 */
export function dailyAxisLabels(
  days: readonly { date: CalendarDate; isToday: boolean }[],
): AxisLabel[] {
  const last = days.length - 1;
  if (last < 0) return [];
  const first: AxisLabel = {
    index: 0,
    label: formatDayMonth(days[0].date),
    align: "start",
  };
  if (last === 0) return [first];
  const end: AxisLabel = {
    index: last,
    label: formatDayMonth(days[last].date),
    align: "end",
  };
  // Labels closer than ~5 days apart (in a month) overlap.
  const room = Math.max(4, Math.round(days.length / 6));
  const fits = (i: number) => i >= room && i <= last - room;

  const today = days.findIndex((d) => d.isToday);
  const middle: AxisLabel[] = [];
  if (today !== -1 && fits(today)) {
    // A date between the start and today when both gaps have room.
    const between = Math.round(today / 2);
    if (fits(between) && today - between >= room) {
      middle.push({
        index: between,
        label: formatDayMonth(days[between].date),
        align: "center",
      });
    }
    middle.push({ index: today, label: "Today", align: "center" });
  } else {
    for (const i of [Math.round(last / 3), Math.round((last * 2) / 3)]) {
      if (fits(i)) {
        middle.push({
          index: i,
          label: formatDayMonth(days[i].date),
          align: "center",
        });
      }
    }
  }
  return [first, ...middle, end];
}

export type Point = readonly [x: number, y: number];

/** A smooth SVG path through the points (Catmull-Rom as cubic Béziers). */
export function smoothPath(points: readonly Point[]): string {
  if (points.length === 0) return "";
  const f = (n: number) => n.toFixed(1);
  let d = `M${f(points[0][0])} ${f(points[0][1])}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}

/** Evenly spaced x positions across `width`, inset by `pad`; one point sits in the middle. */
export function spreadX(count: number, width: number, pad: number): number[] {
  if (count <= 0) return [];
  if (count === 1) return [width / 2];
  const step = (width - pad * 2) / (count - 1);
  return Array.from({ length: count }, (_, i) => pad + i * step);
}

/** Rough width of one character of the trend's 10 px bold axis labels. */
const AXIS_CHAR_WIDTH = 6;

/**
 * Where to put an axis label centred under a point at `x`, kept inside `0…width`: a label that
 * would run off an edge ("21 Nov" under the last point) is lined up with that edge instead.
 */
export function axisLabelPlacement(
  x: number,
  label: string,
  width: number,
): { x: number; anchor: "start" | "middle" | "end" } {
  const half = (label.length * AXIS_CHAR_WIDTH) / 2;
  if (x - half < 0) return { x: 0, anchor: "start" };
  if (x + half > width) return { x: width, anchor: "end" };
  return { x, anchor: "middle" };
}
