import * as cycleQueries from "@/db/queries/cycles.queries";
import * as expenseQueries from "@/db/queries/expenses.queries";
import * as incomeQueries from "@/db/queries/incomes.queries";
import { toCalendarDate } from "@/domain/dates";
import { buildCycleReport } from "@/domain/report";
import type { CalendarDate, CycleReportData, Executor } from "@/types";

import { asOfToday } from "./cycle-list";
import { getDatabase } from "./database";
import { NotFoundError } from "./errors";
import { readActiveLedger, readLedgerView } from "./ledgers";
import { useLiveQuery } from "./live-query";

function readReport(
  db: Executor,
  cycleId: string,
  today: CalendarDate,
): CycleReportData {
  const { id: ledgerId } = readActiveLedger(db);
  const view = readLedgerView(db);
  const row = cycleQueries
    .listPeriods(db, ledgerId)
    .find((period) => period.id === cycleId);
  if (!row) throw new NotFoundError("Cycle", cycleId);
  // What the ledger doesn't track stays out of the PDF, as it does on screen.
  const cycle = {
    ...asOfToday(row, today),
    budgetPaise: view.tracksBudget ? row.budgetPaise : null,
  };

  const range = { from: cycle.startDate, to: cycle.endDate };
  const expenses = expenseQueries.listExpenses(db, ledgerId, range);
  const incomes = view.tracksIncome
    ? incomeQueries.listIncomes(db, ledgerId, range)
    : [];
  const report = buildCycleReport({
    cycle,
    period: view.period,
    tracksIncome: view.tracksIncome,
    today,
    expenses,
    incomes,
  });
  const categoryById = new Map(expenses.map((e) => [e.categoryId, e.category]));

  return {
    ...report,
    categories: report.categories.map((share) => ({
      ...share,
      // Every share comes from an expense, so its category is in the map.
      category: categoryById.get(share.categoryId)!,
    })),
  };
}

/**
 * One cycle's PDF report data: summary, category split, income vs spent, and the statement
 * (expenses as debits, incomes as credits, oldest first). Throws `NotFoundError` when the
 * cycle doesn't exist. `today` decides "Left so far" or "Saved" and the projection.
 */
export function getCycleReport(
  cycleId: string,
  today: CalendarDate = toCalendarDate(),
): CycleReportData {
  return readReport(getDatabase(), cycleId, today);
}

/**
 * `getCycleReport`, live, for the Export screen: undefined while there's no cycle id, or
 * when the cycle is gone (deleted by a restore, say), instead of throwing.
 */
export function useCycleReport(
  cycleId: string | undefined,
  today: CalendarDate,
): CycleReportData | undefined {
  return useLiveQuery(
    ["ledgers", "cycles", "expenses", "incomes", "categories", "settings"],
    (db) => {
      if (!cycleId) return undefined;
      try {
        return readReport(db, cycleId, today);
      } catch (error) {
        if (error instanceof NotFoundError) return undefined;
        throw error;
      }
    },
    [cycleId ?? null, today],
  );
}
