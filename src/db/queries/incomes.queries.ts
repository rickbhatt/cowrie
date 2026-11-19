import { and, desc, eq, gte, isNull, lte, sql } from "drizzle-orm";

import { incomes } from "../models/incomes.models";
import type { DateRange, DeletedOption, Executor } from "../types";

function incomeFilter(
  ledgerId: string,
  { from, to, includeDeleted = false }: DateRange & DeletedOption,
) {
  return and(
    eq(incomes.ledgerId, ledgerId),
    from ? gte(incomes.date, from) : undefined,
    to ? lte(incomes.date, to) : undefined,
    includeDeleted ? undefined : isNull(incomes.deletedAt),
  );
}

/** A ledger's incomes, newest first (by date, then by when they were added). */
export function listIncomes(
  db: Executor,
  ledgerId: string,
  query: DateRange & DeletedOption = {},
) {
  return db
    .select()
    .from(incomes)
    .where(incomeFilter(ledgerId, query))
    .orderBy(desc(incomes.date), desc(incomes.createdAt))
    .all();
}

/** One income, soft-deleted or not (edit sheet, Undo). */
export function getIncome(db: Executor, id: string) {
  return db.select().from(incomes).where(eq(incomes.id, id)).get();
}

/** Total income in a date range, in paise (0 when there's none). */
export function sumIncomes(
  db: Executor,
  ledgerId: string,
  range: DateRange = {},
): number {
  return (
    db
      .select({
        total: sql<number>`coalesce(sum(${incomes.amountPaise}), 0)`.mapWith(
          Number,
        ),
      })
      .from(incomes)
      .where(incomeFilter(ledgerId, range))
      .get()?.total ?? 0
  );
}

/** Whether there's any live income in a date range. */
export function hasIncome(
  db: Executor,
  ledgerId: string,
  range: DateRange,
): boolean {
  return (
    db
      .select({ id: incomes.id })
      .from(incomes)
      .where(incomeFilter(ledgerId, range))
      .limit(1)
      .get() !== undefined
  );
}
