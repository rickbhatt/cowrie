import type { Cycle } from "@/db/models/cycles.models";
import * as cycleQueries from "@/db/queries/cycles.queries";
import { sumExpenses } from "@/db/queries/expenses.queries";
import { sumIncomes } from "@/db/queries/incomes.queries";
import type { Executor } from "@/db/types";
import { cycleStatus, type CycleStatus } from "@/domain/analytics";
import type { CalendarDate } from "@/domain/dates";
import type { Paise } from "@/domain/money";

import { getDatabase } from "./database";
import { assertDate } from "./errors";
import { useLiveQuery } from "./live-query";
import { getSession } from "./session";

/** One cycle with its totals (cycle picker, history). */
export type CycleListItem = {
  cycle: Cycle;
  status: CycleStatus;
  /** The cycle containing today. */
  isCurrent: boolean;
  incomePaise: Paise;
  spentPaise: Paise;
  /** Spent ÷ income; null with no income. */
  spentOfIncome: number | null;
};

function readCycleList(
  db: Executor,
  today: CalendarDate,
  limit: number | undefined,
): CycleListItem[] {
  const { ledgerId } = getSession(db);
  // Cycles after today only exist if the device clock went back; they aren't listed.
  const started = cycleQueries
    .listCycles(db, ledgerId)
    .filter((cycle) => cycle.startDate <= today);
  return started.slice(0, limit).map((cycle) => {
    const range = { from: cycle.startDate, to: cycle.endDate };
    const incomePaise = sumIncomes(db, ledgerId, range);
    const spentPaise = sumExpenses(db, ledgerId, range);
    const status = cycleStatus(cycle, today);
    return {
      cycle,
      status,
      isCurrent: status === "running",
      incomePaise,
      spentPaise,
      spentOfIncome: incomePaise > 0 ? spentPaise / incomePaise : null,
    };
  });
}

/** Cycles that have started, newest first, with their income and spending. */
export function getCycleList(
  today: CalendarDate,
  limit?: number,
): CycleListItem[] {
  assertDate(today);
  return readCycleList(getDatabase(), today, limit);
}

/** `getCycleList`, live. */
export function useCycleList(
  today: CalendarDate,
  limit?: number,
): CycleListItem[] {
  return useLiveQuery(
    ["cycles", "expenses", "incomes", "settings"],
    (db) => readCycleList(db, today, limit),
    [today, limit],
  );
}
