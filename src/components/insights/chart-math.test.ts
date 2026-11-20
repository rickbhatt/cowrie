import { addDays } from "@/domain/dates";

import {
  dailyAxisLabels,
  dailyScaleTop,
  donutSegments,
  smoothPath,
  spreadX,
} from "./chart-math";

describe("donutSegments", () => {
  it("splits the ring by share of the base, with gaps", () => {
    expect(donutSegments([300, 100], 400, 100, 2)).toEqual([
      { length: 73, start: 0 },
      { length: 23, start: 75 },
    ]);
  });

  it("fills only part of the ring against a larger base (% of income)", () => {
    const [segment] = donutSegments([250], 1000, 100, 0);
    expect(segment.length).toBe(25);
  });

  it("caps at a full ring when spending is over the base", () => {
    const segments = donutSegments([600, 600], 1000, 100, 0);
    expect(segments.map((s) => s.length)).toEqual([50, 50]);
  });

  it("keeps tiny shares visible and handles nothing to draw", () => {
    expect(donutSegments([1, 999], 1000, 100, 2.5)[0].length).toBe(0.5);
    expect(donutSegments([], 0, 100)).toEqual([]);
  });
});

describe("dailyScaleTop", () => {
  it("is the largest day normally", () => {
    expect(dailyScaleTop([100, 300, 200])).toBe(300);
  });

  it("scales to the next day when one day is far above the rest", () => {
    expect(dailyScaleTop([8000, 2500, 400])).toBeCloseTo(2750);
  });

  it("keeps the floor and is never zero", () => {
    expect(dailyScaleTop([100, 50], 400)).toBe(400);
    expect(dailyScaleTop([])).toBe(1);
    expect(dailyScaleTop([0, 0])).toBe(1);
  });
});

describe("dailyAxisLabels", () => {
  const cycle = (length: number, todayIndex = -1) =>
    Array.from({ length }, (_, i) => ({
      date: addDays("2026-10-25", i),
      isToday: i === todayIndex,
    }));

  it("labels the start, a date before today, today and the end (running)", () => {
    expect(dailyAxisLabels(cycle(31, 22))).toEqual([
      { index: 0, label: "25 Oct", align: "start" },
      { index: 11, label: "5 Nov", align: "center" },
      { index: 22, label: "Today", align: "center" },
      { index: 30, label: "24 Nov", align: "end" },
    ]);
  });

  it("drops Today when it's too close to an end", () => {
    const labels = dailyAxisLabels(cycle(31, 1)).map((l) => l.label);
    expect(labels).toEqual(["25 Oct", "4 Nov", "14 Nov", "24 Nov"]);
  });

  it("uses thirds for a finished cycle", () => {
    expect(dailyAxisLabels(cycle(30)).map((l) => l.index)).toEqual([
      0, 10, 19, 29,
    ]);
  });

  it("handles very short cycles", () => {
    expect(dailyAxisLabels(cycle(1))).toHaveLength(1);
    expect(dailyAxisLabels(cycle(2)).map((l) => l.index)).toEqual([0, 1]);
    expect(dailyAxisLabels([])).toEqual([]);
  });
});

describe("smoothPath / spreadX", () => {
  it("draws a curve through every point", () => {
    expect(smoothPath([])).toBe("");
    expect(smoothPath([[0, 10]])).toBe("M0.0 10.0");
    const d = smoothPath([
      [0, 10],
      [10, 0],
      [20, 10],
    ]);
    expect(d.startsWith("M0.0 10.0 C")).toBe(true);
    expect(d.endsWith("20.0 10.0")).toBe(true);
    expect(d.match(/C/g)).toHaveLength(2);
  });

  it("spreads points evenly, centring a single one", () => {
    expect(spreadX(3, 100, 10)).toEqual([10, 50, 90]);
    expect(spreadX(1, 100, 10)).toEqual([50]);
    expect(spreadX(0, 100, 10)).toEqual([]);
  });
});
