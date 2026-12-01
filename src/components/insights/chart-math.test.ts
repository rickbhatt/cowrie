import { addDays } from "@/domain/dates";

import {
  axisLabelLines,
  axisLabelPlacement,
  dailyAxisLabels,
  dailyScaleTop,
  donutSegments,
  mixSegments,
  linePath,
  peakLabelLift,
  spreadX,
  sweptLength,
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

describe("linePath / spreadX", () => {
  it("draws straight segments through every point", () => {
    expect(linePath([])).toBe("");
    expect(linePath([[0, 10]])).toBe("M0.0 10.0");
    expect(
      linePath([
        [0, 10],
        [10, 0],
        [20, 10],
      ]),
    ).toBe("M0.0 10.0 L10.0 0.0 L20.0 10.0");
  });

  it("spreads points evenly, centring a single one", () => {
    expect(spreadX(3, 100, 10)).toEqual([10, 50, 90]);
    expect(spreadX(1, 100, 10)).toEqual([50]);
    expect(spreadX(0, 100, 10)).toEqual([]);
  });
});

describe("mixSegments", () => {
  const spending = [
    { start: 0, length: 60 },
    { start: 62.5, length: 30 },
  ];
  const income = [
    { start: 0, length: 30 },
    { start: 32.5, length: 15 },
  ];

  it("is the first basis at 0 and the second at 1", () => {
    expect(mixSegments(spending, income, 0, 2)).toEqual(spending);
    expect(mixSegments(spending, income, 1, 2)).toEqual(income);
  });

  it("blends starts and lengths part-way", () => {
    expect(mixSegments(spending, income, 0.5, 2)).toEqual([
      { start: 0, length: 45 },
      { start: 47.5, length: 22.5 },
    ]);
  });

  it("shrinks segments to nothing when one side has none (no income)", () => {
    expect(mixSegments(spending, [], 1, 2)).toEqual([
      { start: 0, length: 0 },
      { start: 0, length: 0 },
    ]);
    expect(mixSegments([], [], 0.5, 1)).toEqual([{ start: 0, length: 0 }]);
  });
});

describe("sweptLength", () => {
  const segment = { start: 100, length: 50 };

  it("hides a segment the sweep hasn't reached", () => {
    expect(sweptLength(segment, 0)).toBe(0);
    expect(sweptLength(segment, 100)).toBe(0);
  });

  it("shows the part already swept", () => {
    expect(sweptLength(segment, 120)).toBe(20);
  });

  it("never shows more than the segment", () => {
    expect(sweptLength(segment, 500)).toBe(50);
  });
});

describe("peakLabelLift", () => {
  it("sits just above the bar when the average line is clear of the label", () => {
    expect(peakLabelLift(100, 150, 16)).toBe(2);
    expect(peakLabelLift(100, 40, 16)).toBe(2);
    expect(peakLabelLift(100, null, 16)).toBe(2);
  });

  it("moves above the average line when the line would cross the label", () => {
    // Line level with the bar's top (one day of spending: the peak is the average).
    expect(peakLabelLift(20, 20, 16)).toBe(4);
    // Line through the middle of the label: lift so the label's bottom clears it.
    expect(peakLabelLift(100, 92, 16)).toBe(12);
    expect(peakLabelLift(100, 84, 16)).toBe(20);
  });
});

describe("axisLabelLines", () => {
  it("puts a month span over two lines", () => {
    expect(axisLabelLines("Oct–Nov")).toEqual(["Oct –", "Nov"]);
  });

  it("keeps a single month or a date on one line", () => {
    expect(axisLabelLines("Nov")).toEqual(["Nov"]);
    expect(axisLabelLines("21 Nov")).toEqual(["21 Nov"]);
  });
});

describe("axisLabelPlacement", () => {
  it("centres a label that fits under its point", () => {
    expect(axisLabelPlacement(100, "Nov", 330)).toEqual({
      x: 100,
      anchor: "middle",
    });
  });

  it("lines a label up with the right edge when it would run off", () => {
    expect(axisLabelPlacement(318, "21 Nov", 330)).toEqual({
      x: 330,
      anchor: "end",
    });
  });

  it("lines a label up with the left edge when it would run off", () => {
    expect(axisLabelPlacement(12, "1 Jul", 330)).toEqual({
      x: 0,
      anchor: "start",
    });
  });
});
