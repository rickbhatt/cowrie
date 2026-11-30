import { cycleSummary } from "@/domain/analytics";

import {
  comparisonLabel,
  dailyAverageLabel,
  daysToGoLabel,
  summaryFootnote,
  summaryItems,
  trendIncomeLabel,
  trendSpentLabel,
} from "./labels";

const PREVIOUS = { startDate: "2026-09-25", endDate: "2026-10-24" };
const CURRENT = { startDate: "2026-10-25", endDate: "2026-11-24" };

const expense = (amountPaise: number, date: string) => ({
  id: date + amountPaise,
  amountPaise,
  date,
  categoryId: "food",
  paymentMethod: "upi" as const,
});
const income = (amountPaise: number, date: string) => ({ amountPaise, date });

describe("summaryItems", () => {
  it("compares a running cycle with the same days of the last one", () => {
    const summary = cycleSummary({
      cycle: CURRENT,
      previous: PREVIOUS,
      today: "2026-11-16",
      expenses: [
        expense(1_000_000, "2026-09-26"),
        expense(1_060_000, "2026-11-01"),
      ],
      incomes: [
        income(4_500_000, "2026-09-25"),
        income(4_600_000, "2026-10-25"),
      ],
    });
    expect(summaryItems(summary, PREVIOUS, 9)).toEqual([
      {
        label: "Income",
        value: "₹46,000",
        tone: "default",
        delta: { text: "▲ ₹1,000 vs last", tone: "success" },
      },
      {
        label: "Spent",
        value: "₹10,600",
        tone: "default",
        delta: { text: "▲ 6% vs last", tone: "bad" },
      },
      {
        label: "Left so far",
        value: "₹35,400",
        tone: "success",
        delta: { text: "9 days to go", tone: "muted" },
      },
      {
        label: "Savings rate",
        value: "77%",
        tone: "default",
        // 77.0% now vs 77.8% then.
        delta: { text: "▼ 1 pt vs last", tone: "bad" },
      },
    ]);
  });

  it("names the previous cycle and calls it Saved once finished", () => {
    const summary = cycleSummary({
      cycle: PREVIOUS,
      previous: { startDate: "2026-08-25", endDate: "2026-09-24" },
      today: "2026-11-16",
      expenses: [
        expense(3_000_000, "2026-09-01"),
        expense(2_000_000, "2026-10-01"),
      ],
      incomes: [
        income(4_000_000, "2026-08-25"),
        income(4_000_000, "2026-09-25"),
      ],
    });
    const items = summaryItems(
      summary,
      { startDate: "2026-08-25", endDate: "2026-09-24" },
      0,
    );
    expect(items[1].delta).toEqual({
      text: "▼ 33% vs Aug–Sep",
      tone: "success",
    });
    expect(items[2]).toEqual({
      label: "Saved",
      value: "₹20,000",
      tone: "success",
      delta: { text: "▲ 100% vs Aug–Sep", tone: "success" },
    });
    expect(items[3].delta?.text).toBe("▲ 25 pts vs Aug–Sep");
  });

  it("shows dashes without income, and amounts when last cycle spent nothing", () => {
    const summary = cycleSummary({
      cycle: CURRENT,
      previous: PREVIOUS,
      today: "2026-11-16",
      expenses: [expense(50_000, "2026-11-01")],
      incomes: [],
    });
    const [inc, spent, left, rate] = summaryItems(summary, PREVIOUS, 9);
    expect(inc).toMatchObject({ value: "₹0", tone: "muted", delta: null });
    expect(spent.delta).toEqual({ text: "▲ ₹500 vs last", tone: "bad" });
    expect(left).toMatchObject({ value: "—", tone: "muted" });
    expect(rate).toMatchObject({ value: "—", tone: "muted", delta: null });
  });

  it("says just No change when a figure is the same as last cycle", () => {
    const summary = cycleSummary({
      cycle: PREVIOUS,
      previous: { startDate: "2026-08-25", endDate: "2026-09-24" },
      today: "2026-11-16",
      expenses: [expense(100_000, "2026-09-01")],
      incomes: [
        income(4_000_000, "2026-08-25"),
        income(4_000_000, "2026-09-25"),
      ],
    });
    const [inc] = summaryItems(
      summary,
      { startDate: "2026-08-25", endDate: "2026-09-24" },
      0,
    );
    expect(inc.delta).toEqual({ text: "No change", tone: "muted" });
  });

  it("has no Income or Spent delta while that figure is ₹0", () => {
    const summary = cycleSummary({
      cycle: CURRENT,
      previous: PREVIOUS,
      today: "2026-11-16",
      expenses: [expense(1_000_000, "2026-09-26")],
      incomes: [income(4_500_000, "2026-09-25")],
    });
    const [inc, spent] = summaryItems(summary, PREVIOUS, 9);
    expect(inc).toMatchObject({ value: "₹0", delta: null });
    expect(spent).toMatchObject({ value: "₹0", delta: null });
  });

  it("marks an overspent cycle and has no deltas without a previous cycle", () => {
    const summary = cycleSummary({
      cycle: CURRENT,
      today: "2026-11-24",
      expenses: [expense(200_000, "2026-11-01")],
      incomes: [income(100_000, "2026-10-25")],
    });
    const items = summaryItems(summary, null, 1);
    expect(items[0].delta).toBeNull();
    expect(items[1].delta).toBeNull();
    expect(items[2]).toMatchObject({
      value: "-₹1,000",
      tone: "destructive",
      delta: { text: "Last day" },
    });
    expect(items[3]).toMatchObject({ value: "-100%", delta: null });
  });
});

describe("summary copy", () => {
  const running = cycleSummary({
    cycle: CURRENT,
    previous: PREVIOUS,
    today: "2026-11-16",
    expenses: [],
    incomes: [],
  });
  const finished = cycleSummary({
    cycle: PREVIOUS,
    today: "2026-11-16",
    expenses: [],
    incomes: [],
  });

  it("says what the deltas compare with", () => {
    expect(comparisonLabel(running, PREVIOUS)).toBe("vs last");
    expect(comparisonLabel(finished, PREVIOUS)).toBe("vs Sep–Oct");
    expect(summaryFootnote(running, true)).toBe(
      "Running cycle: compared with day 23 of last cycle.",
    );
    expect(summaryFootnote(running, false)).toBe(
      "Running cycle: there's no earlier cycle to compare with yet.",
    );
    expect(summaryFootnote(finished, true)).toBe(
      "Final figures, compared with the whole previous cycle.",
    );
    expect(summaryFootnote(finished, false)).toBe(
      "Final figures. There's no earlier cycle to compare with.",
    );
  });

  it("counts the days to go", () => {
    expect(daysToGoLabel(9)).toBe("9 days to go");
    expect(daysToGoLabel(1)).toBe("Last day");
  });
});

describe("chart labels", () => {
  it("describes the daily average", () => {
    expect(dailyAverageLabel(80_000, false)).toBe("Avg ₹800 a day so far");
    expect(dailyAverageLabel(100_000, true)).toBe("Avg ₹1,000 a day");
    expect(dailyAverageLabel(null, false)).toBeNull();
  });

  it("labels the trend lines", () => {
    expect(trendIncomeLabel(4_600_000)).toBe("Income ₹46k");
    expect(trendSpentLabel(1_840_000, 2_780_000)).toBe("Spent ₹18.4k → ₹27.8k");
    expect(trendSpentLabel(3_080_000, null)).toBe("Spent ₹30.8k");
  });
});
