import {
  and,
  desc,
  eq,
  getTableColumns,
  gte,
  isNull,
  lte,
  sql,
} from "drizzle-orm";

import type { DateRange, DeletedOption, Executor, ExpenseQuery } from "@/types";

import { categories } from "../models/categories.models";
import { expenses } from "../models/expenses.models";

/** The category fields an expense row shows (name, icon, colour). */
const categoryColumns = {
  id: categories.id,
  name: categories.name,
  icon: categories.icon,
  color: categories.color,
  isHidden: categories.isHidden,
  deletedAt: categories.deletedAt,
};

function expenseFilter(
  ledgerId: string,
  { from, to, includeDeleted = false }: DateRange & DeletedOption,
) {
  return and(
    eq(expenses.ledgerId, ledgerId),
    from ? gte(expenses.date, from) : undefined,
    to ? lte(expenses.date, to) : undefined,
    includeDeleted ? undefined : isNull(expenses.deletedAt),
  );
}

/**
 * A ledger's expenses with their category, newest first (by date, then by when they
 * were added). The category is joined even when it's hidden or soft-deleted, so past
 * expenses keep their label.
 */
export function listExpenses(
  db: Executor,
  ledgerId: string,
  query: ExpenseQuery = {},
) {
  return db
    .select({ ...getTableColumns(expenses), category: categoryColumns })
    .from(expenses)
    .innerJoin(categories, eq(expenses.categoryId, categories.id))
    .where(
      and(
        expenseFilter(ledgerId, query),
        query.categoryId
          ? eq(expenses.categoryId, query.categoryId)
          : undefined,
      ),
    )
    .orderBy(desc(expenses.date), desc(expenses.createdAt))
    .all();
}

/** One expense with its category, soft-deleted or not (edit sheet, Undo). */
export function getExpense(db: Executor, id: string) {
  return db
    .select({ ...getTableColumns(expenses), category: categoryColumns })
    .from(expenses)
    .innerJoin(categories, eq(expenses.categoryId, categories.id))
    .where(eq(expenses.id, id))
    .get();
}

/**
 * Category ids by when an expense was last added in them, most recent first (the Add
 * expense sheet's quick row). Deleted expenses don't count.
 */
export function recentCategoryIds(
  db: Executor,
  ledgerId: string,
  limit: number,
): string[] {
  return db
    .select({ categoryId: expenses.categoryId })
    .from(expenses)
    .where(and(eq(expenses.ledgerId, ledgerId), isNull(expenses.deletedAt)))
    .groupBy(expenses.categoryId)
    .orderBy(desc(sql`max(${expenses.createdAt})`))
    .limit(limit)
    .all()
    .map((row) => row.categoryId);
}

/** Total spent in a date range, in paise (0 when there's nothing). */
export function sumExpenses(
  db: Executor,
  ledgerId: string,
  range: DateRange = {},
): number {
  return (
    db
      .select({
        total: sql<number>`coalesce(sum(${expenses.amountPaise}), 0)`.mapWith(
          Number,
        ),
      })
      .from(expenses)
      .where(expenseFilter(ledgerId, range))
      .get()?.total ?? 0
  );
}

/** How many live expenses a user has recorded, in every ledger. */
export function countUserExpenses(db: Executor, userId: string): number {
  return (
    db
      .select({ count: sql<number>`count(*)`.mapWith(Number) })
      .from(expenses)
      .where(and(eq(expenses.createdBy, userId), isNull(expenses.deletedAt)))
      .get()?.count ?? 0
  );
}

/** How many live expenses a category has in a ledger. */
export function countCategoryExpenses(
  db: Executor,
  ledgerId: string,
  categoryId: string,
): number {
  return (
    db
      .select({ count: sql<number>`count(*)`.mapWith(Number) })
      .from(expenses)
      .where(
        and(expenseFilter(ledgerId, {}), eq(expenses.categoryId, categoryId)),
      )
      .get()?.count ?? 0
  );
}
