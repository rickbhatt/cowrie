/**
 * Cycle report: the figures for one cycle's PDF export. Built from the same analytics
 * functions as Home and Insights, so the report's numbers always match the app.
 *
 * Callers pass the cycle (with its budget), "today", and the entries they have; entries
 * dated outside the cycle are left out.
 */

import type {
  BuildCycleReportInput,
  CycleReport,
  CycleSummary,
  IncomeSplit,
  Paise,
  Projection,
  ReportCycle,
  ReportEntry,
  ReportExpense,
  ReportSummary,
  StatementRow,
} from "@/types";

import {
  budgetStatus,
  categoryBreakdown,
  cycleSummary,
  entriesInRange,
} from "./analytics";
import { cycleLength } from "./cycles";
import { summaryMetricLabel } from "./ledger-view";

export function buildCycleReport<
  C extends ReportCycle,
  E extends ReportExpense,
  I extends ReportEntry,
>({
  cycle,
  period = "cycles",
  tracksIncome = true,
  today,
  expenses,
  incomes,
}: BuildCycleReportInput<C, E, I>): CycleReport<C, E, I> {
  const cycleExpenses = entriesInRange(expenses, cycle);
  const cycleIncomes = entriesInRange(incomes, cycle);
  const summary = cycleSummary({
    cycle,
    today,
    expenses: cycleExpenses,
    incomes: cycleIncomes,
  });

  return {
    cycle,
    summary: reportSummary({ cycle, period, tracksIncome }, summary),
    categories: categoryBreakdown(cycleExpenses, cycle, summary.incomePaise),
    incomeSplit: incomeSplit(summary.incomePaise, summary.spentPaise),
    statement: statementRows(cycleExpenses, cycleIncomes),
  };
}

function reportSummary(
  {
    cycle,
    period,
    tracksIncome,
  }: Pick<ReportSummary, "period" | "tracksIncome"> & { cycle: ReportCycle },
  summary: CycleSummary,
): ReportSummary {
  const { budgetPaise } = cycle;
  // The report ends on the day it's made; there's still no end to project to.
  const projection: Projection =
    period === "open-ended" ? { kind: "open-ended" } : summary.projection;
  return {
    period,
    tracksIncome,
    status: summary.status,
    daysInCycle: cycleLength(cycle),
    daysElapsed: summary.daysElapsed,
    incomePaise: summary.incomePaise,
    budgetPaise,
    spentPaise: summary.spentPaise,
    leftPaise: summary.leftPaise,
    leftLabel: summaryMetricLabel("left-of-income", summary.status),
    spentOfIncome: summary.spentOfIncome,
    savingsRate: summary.savingsRate,
    budgetUsed:
      budgetPaise !== null && budgetPaise > 0
        ? summary.spentPaise / budgetPaise
        : null,
    budget: budgetStatus(budgetPaise, summary.spentPaise, projection),
    projection,
  };
}

/** How the income divides into spent and left; null with no income. */
export function incomeSplit(
  incomePaise: Paise,
  spentPaise: Paise,
): IncomeSplit | null {
  if (incomePaise <= 0) return null;
  const leftPaise = Math.max(0, incomePaise - spentPaise);
  return {
    incomePaise,
    spentPaise,
    leftPaise,
    overspentPaise: Math.max(0, spentPaise - incomePaise),
    spentShare: Math.min(1, spentPaise / incomePaise),
    leftShare: leftPaise / incomePaise,
  };
}

/**
 * Expenses as debits and incomes as credits, oldest first. Entries on the same day keep
 * the order they were added in.
 */
export function statementRows<E extends ReportEntry, I extends ReportEntry>(
  expenses: readonly E[],
  incomes: readonly I[],
): StatementRow<E, I>[] {
  const rows: StatementRow<E, I>[] = [
    ...expenses.map((entry) => ({
      kind: "debit" as const,
      date: entry.date,
      amountPaise: entry.amountPaise,
      entry,
    })),
    ...incomes.map((entry) => ({
      kind: "credit" as const,
      date: entry.date,
      amountPaise: entry.amountPaise,
      entry,
    })),
  ];
  return rows.sort(
    (a, b) =>
      (a.date < b.date ? -1 : a.date > b.date ? 1 : 0) ||
      a.entry.createdAt.getTime() - b.entry.createdAt.getTime() ||
      a.entry.id.localeCompare(b.entry.id),
  );
}
