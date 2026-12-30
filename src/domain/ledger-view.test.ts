import type { LedgerView, LedgerViewInput } from "@/types";

import { homeHeroLabel, ledgerView, summaryMetricLabel } from "./ledger-view";

const BOOLEANS = [true, false];

/** Every combination of the three switches and the end date. */
const ALL: LedgerViewInput[] = BOOLEANS.flatMap((usesCycles) =>
  BOOLEANS.flatMap((tracksIncome) =>
    BOOLEANS.flatMap((tracksBudget) =>
      BOOLEANS.map((hasEndDate) => ({
        usesCycles,
        tracksIncome,
        tracksBudget,
        hasEndDate,
      })),
    ),
  ),
);

type Money = Pick<LedgerViewInput, "tracksIncome" | "tracksBudget">;
type Period = Pick<LedgerViewInput, "usesCycles" | "hasEndDate">;

const PERIODS: [LedgerView["period"], Period][] = [
  ["cycles", { usesCycles: true, hasEndDate: true }],
  ["dated", { usesCycles: false, hasEndDate: true }],
  ["open-ended", { usesCycles: false, hasEndDate: false }],
];

const MONEY: [
  string,
  Money,
  LedgerView["home"],
  LedgerView["insights"]["summary"],
][] = [
  [
    "income and budget",
    { tracksIncome: true, tracksBudget: true },
    {
      cards: ["income", "spent", "left-of-income"],
      hero: "spent-of-income",
      showsBudgetRow: true,
    },
    ["income", "spent", "left-of-income", "savings-rate"],
  ],
  [
    "income only",
    { tracksIncome: true, tracksBudget: false },
    {
      cards: ["income", "spent", "left-of-income"],
      hero: "spent-of-income",
      showsBudgetRow: false,
    },
    ["income", "spent", "left-of-income", "savings-rate"],
  ],
  [
    "budget only",
    { tracksIncome: false, tracksBudget: true },
    {
      cards: ["budget", "spent", "left-of-budget"],
      hero: "spent-of-budget",
      showsBudgetRow: false,
    },
    ["budget", "spent", "left-of-budget"],
  ],
  [
    "neither",
    { tracksIncome: false, tracksBudget: false },
    { cards: [], hero: "total-spent", showsBudgetRow: false },
    ["spent"],
  ],
];

describe("ledgerView", () => {
  describe.each(PERIODS)("%s", (period, periodInput) => {
    it.each(MONEY)("%s", (_name, money, home, summary) => {
      const cycles = period === "cycles";
      const ends = period !== "open-ended";
      const income = money.tracksIncome;
      expect(ledgerView({ ...periodInput, ...money })).toEqual({
        period,
        ...money,
        showsTimeElapsed: ends,
        showsProjection: ends,
        home,
        insights: {
          summary,
          showsDeltas: cycles,
          sections: cycles
            ? ["daily", "categories", "trend", "payments", "top-expenses"]
            : ["daily", "categories", "payments", "top-expenses"],
          categoryBases: income ? ["spend", "income"] : ["spend"],
          trendShowsIncome: cycles && income,
        },
        history: cycles ? (income ? "savings" : "spending") : null,
      });
    });
  });

  it("ignores the end date with Cycles on: a cycle always ends", () => {
    for (const input of ALL.filter((i) => i.usesCycles)) {
      expect(ledgerView({ ...input, hasEndDate: false })).toEqual(
        ledgerView({ ...input, hasEndDate: true }),
      );
    }
  });

  it("never shows anything based on income with Income off", () => {
    for (const input of ALL.filter((i) => !i.tracksIncome)) {
      const view = ledgerView(input);
      const metrics = [...view.home.cards, ...view.insights.summary];
      expect(metrics).not.toContain("income");
      expect(metrics).not.toContain("left-of-income");
      expect(metrics).not.toContain("savings-rate");
      expect(view.home.hero).not.toBe("spent-of-income");
      expect(view.insights.categoryBases).not.toContain("income");
      expect(view.insights.trendShowsIncome).toBe(false);
      expect(view.history).not.toBe("savings");
    }
  });

  it("never shows anything about the budget with Budget off", () => {
    for (const input of ALL.filter((i) => !i.tracksBudget)) {
      const view = ledgerView(input);
      const metrics = [...view.home.cards, ...view.insights.summary];
      expect(metrics).not.toContain("budget");
      expect(metrics).not.toContain("left-of-budget");
      expect(view.home.hero).not.toBe("spent-of-budget");
      expect(view.home.showsBudgetRow).toBe(false);
    }
  });
});

describe("summaryMetricLabel", () => {
  it.each([
    ["income", "Income"],
    ["budget", "Budget"],
    ["spent", "Spent"],
    ["left-of-budget", "Left of budget"],
    ["savings-rate", "Savings rate"],
  ] as const)("%s is %s, running or finished", (metric, label) => {
    expect(summaryMetricLabel(metric, "running")).toBe(label);
    expect(summaryMetricLabel(metric, "finished")).toBe(label);
  });

  it("calls what's left of the income 'Saved' only once finished", () => {
    expect(summaryMetricLabel("left-of-income", "upcoming")).toBe(
      "Left so far",
    );
    expect(summaryMetricLabel("left-of-income", "running")).toBe("Left so far");
    expect(summaryMetricLabel("left-of-income", "finished")).toBe("Saved");
  });
});

describe("homeHeroLabel", () => {
  it.each([
    ["spent-of-income", "Spent of income"],
    ["spent-of-budget", "Spent of budget"],
    ["total-spent", "Total spent"],
  ] as const)("%s", (hero, label) => {
    expect(homeHeroLabel(hero)).toBe(label);
  });
});
