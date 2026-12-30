/**
 * Ledger view: what the screens show for a ledger, worked out from its switches (Cycles,
 * Income, Budget) and whether its period has an end date. Screens branch on this result,
 * never on the ledger's flags.
 *
 * It says what a ledger can show, not what there's data for: a ledger that tracks income
 * but has none yet still gets the income figures (the UI shows "Add income"), and the
 * projection still waits for day 4 (`projectSpending`).
 */

import type {
  CycleStatus,
  HomeHero,
  InsightsSectionKey,
  LedgerView,
  LedgerViewInput,
  SummaryMetric,
} from "@/types";

export function ledgerView({
  usesCycles,
  tracksIncome,
  tracksBudget,
  hasEndDate,
}: LedgerViewInput): LedgerView {
  // Cycles always end; only a period with Cycles off can be open-ended.
  const ends = usesCycles || hasEndDate;
  return {
    period: usesCycles ? "cycles" : hasEndDate ? "dated" : "open-ended",
    tracksIncome,
    tracksBudget,
    showsTimeElapsed: ends,
    showsProjection: ends,
    home: {
      cards: homeCards(tracksIncome, tracksBudget),
      hero: homeHero(tracksIncome, tracksBudget),
      // Without income the budget is the hero itself, so the row would repeat it.
      showsBudgetRow: tracksIncome && tracksBudget,
    },
    insights: {
      summary: insightsSummary(tracksIncome, tracksBudget),
      showsDeltas: usesCycles,
      sections: insightsSections(usesCycles),
      categoryBases: tracksIncome ? ["spend", "income"] : ["spend"],
      trendShowsIncome: usesCycles && tracksIncome,
    },
    history: usesCycles ? (tracksIncome ? "savings" : "spending") : null,
  };
}

/** The stat cards over Home's hero. None when the hero already shows the only figure. */
function homeCards(income: boolean, budget: boolean): SummaryMetric[] {
  if (income) return ["income", "spent", "left-of-income"];
  if (budget) return ["budget", "spent", "left-of-budget"];
  return [];
}

/** Income is the baseline when it's tracked, then the budget. */
function homeHero(income: boolean, budget: boolean): HomeHero {
  if (income) return "spent-of-income";
  if (budget) return "spent-of-budget";
  return "total-spent";
}

function insightsSummary(income: boolean, budget: boolean): SummaryMetric[] {
  if (income) return ["income", "spent", "left-of-income", "savings-rate"];
  if (budget) return ["budget", "spent", "left-of-budget"];
  return ["spent"];
}

/** In screen order. The trend compares cycles, so it needs them. */
function insightsSections(usesCycles: boolean): InsightsSectionKey[] {
  return usesCycles
    ? ["daily", "categories", "trend", "payments", "top-expenses"]
    : ["daily", "categories", "payments", "top-expenses"];
}

/** A summary figure's label. What's left of the income is "Saved" once the period is over. */
export function summaryMetricLabel(
  metric: SummaryMetric,
  status: CycleStatus,
): string {
  switch (metric) {
    case "income":
      return "Income";
    case "budget":
      return "Budget";
    case "spent":
      return "Spent";
    case "left-of-income":
      return status === "finished" ? "Saved" : "Left so far";
    case "left-of-budget":
      return "Left of budget";
    case "savings-rate":
      return "Savings rate";
  }
}

export function homeHeroLabel(hero: HomeHero): string {
  switch (hero) {
    case "spent-of-income":
      return "Spent of income";
    case "spent-of-budget":
      return "Spent of budget";
    case "total-spent":
      return "Total spent";
  }
}
