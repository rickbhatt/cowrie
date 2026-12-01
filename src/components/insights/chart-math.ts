/*
 * Geometry for the Insights charts, as pure functions so it's unit-tested apart from the
 * SVG and views that draw it.
 */
import { formatDayMonth } from "@/domain/dates";
import type { AxisLabel, CalendarDate, DonutSegment, Point } from "@/types";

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

/**
 * How far above its bar's top the daily chart's peak label sits (bottom edge to bar top, px).
 * Normally `gap`; when the average line (`lineY`) would run through the label, the label moves
 * up so its bottom clears the line by `clear`. Ys are measured down from the chart's top.
 */
export function peakLabelLift(
  barTopY: number,
  lineY: number | null,
  labelHeight: number,
  gap = 2,
  clear = 4,
): number {
  if (lineY === null) return gap;
  const labelTop = barTopY - gap - labelHeight;
  const crosses = lineY >= labelTop - gap && lineY <= barTopY + gap;
  return crosses ? Math.max(gap, barTopY - lineY + clear) : gap;
}

/** An SVG path of straight segments through the points (canvas: the trend's lines). */
export function linePath(points: readonly Point[]): string {
  const f = (n: number) => n.toFixed(1);
  return points
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${f(x)} ${f(y)}`)
    .join(" ");
}

/** Evenly spaced x positions across `width`, inset by `pad`; one point sits in the middle. */
export function spreadX(count: number, width: number, pad: number): number[] {
  if (count <= 0) return [];
  if (count === 1) return [width / 2];
  const step = (width - pad * 2) / (count - 1);
  return Array.from({ length: count }, (_, i) => pad + i * step);
}

/** Rough width of one character of the trend's 12 px bold axis labels. */
const AXIS_CHAR_WIDTH = 7.2;

/**
 * A trend axis label as lines: a month span goes over two ("Oct –" / "Nov") so neighbours
 * never run together; anything else stays on one line.
 */
export function axisLabelLines(label: string): string[] {
  const [from, to] = label.split("–");
  return to === undefined ? [label] : [`${from} –`, to];
}

/**
 * Where to put an axis label centred under a point at `x`, kept inside `0…width`: a label that
 * would run off an edge ("21 Nov" under the last point) is lined up with that edge instead.
 */
export function axisLabelPlacement(
  x: number,
  label: string,
  width: number,
): { x: number; anchor: "start" | "middle" | "end" } {
  const longest = Math.max(...axisLabelLines(label).map((l) => l.length));
  const half = (longest * AXIS_CHAR_WIDTH) / 2;
  if (x - half < 0) return { x: 0, anchor: "start" };
  if (x + half > width) return { x: width, anchor: "end" };
  return { x, anchor: "middle" };
}
