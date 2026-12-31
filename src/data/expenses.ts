import { newId } from "@/db/id";
import * as mutations from "@/db/mutations/expenses.mutations";
import * as queries from "@/db/queries/expenses.queries";
import { getLedger } from "@/db/queries/ledgers.queries";
import { getSyncLedger } from "@/db/queries/sync.queries";
import { PAYMENT_METHODS } from "@/domain/entries";
import type {
  DateRange,
  ExpenseInput,
  ExpenseQuery,
  ExpenseWithCategory,
  Paise,
} from "@/types";

import { assertUsableCategory } from "./categories";
import { getDatabase, write } from "./database";
import { assertAmount, assertDate, cleanNote, NotFoundError } from "./errors";
import { readMemberLedger } from "./ledgers";
import { useLiveQuery } from "./live-query";
import { getSession } from "./session";

function assertPaymentMethod(method: string): void {
  if (!(PAYMENT_METHODS as readonly string[]).includes(method)) {
    throw new RangeError(`Unknown payment method ${method}`);
  }
}

export function listExpenses(query?: ExpenseQuery): ExpenseWithCategory[] {
  const db = getDatabase();
  return queries.listExpenses(db, getSession(db).ledgerId, query);
}

/** One expense, deleted or not. */
export function getExpense(id: string): ExpenseWithCategory | undefined {
  return queries.getExpense(getDatabase(), id);
}

/** Total spent in a date range, in paise. */
export function sumExpenses(range?: DateRange): Paise {
  const db = getDatabase();
  return queries.sumExpenses(db, getSession(db).ledgerId, range);
}

/** Records an expense in the active ledger, or in `ledgerId`. Returns its id. */
export function addExpense(input: ExpenseInput): string {
  assertAmount(input.amountPaise);
  assertDate(input.date);
  assertPaymentMethod(input.paymentMethod);
  const id = newId();
  write(["expenses"], (tx) => {
    const session = getSession(tx);
    const { userId } = session;
    const ledgerId = input.ledgerId
      ? readMemberLedger(tx, input.ledgerId).id
      : session.ledgerId;
    assertUsableCategory(tx, input.categoryId, ledgerId);
    mutations.insertExpense(tx, {
      id,
      ledgerId,
      createdBy: userId,
      amountPaise: input.amountPaise,
      date: input.date,
      categoryId: input.categoryId,
      paymentMethod: input.paymentMethod,
      note: cleanNote(input.note),
    });
  });
  return id;
}

/**
 * Edits an expense. Changing its date moves it to that date's cycle; changing its ledger needs
 * a category of the new one. Moved out of a shared ledger, it's deleted there and becomes a new
 * expense (with a new id) in the other: that's how the members' phones hear that it left.
 */
export function updateExpense(
  id: string,
  changes: Partial<ExpenseInput>,
): void {
  if (changes.amountPaise !== undefined) assertAmount(changes.amountPaise);
  if (changes.date !== undefined) assertDate(changes.date);
  if (changes.paymentMethod !== undefined)
    assertPaymentMethod(changes.paymentMethod);
  const { note, ...rest } = changes;
  write(["expenses"], (tx) => {
    const expense = queries.getExpense(tx, id);
    if (!expense) throw new NotFoundError("Expense", id);
    const ledgerId = rest.ledgerId ?? expense.ledgerId;
    const moves = ledgerId !== expense.ledgerId;
    if (moves) readMemberLedger(tx, ledgerId);
    if (moves || rest.categoryId !== undefined) {
      assertUsableCategory(tx, rest.categoryId ?? expense.categoryId, ledgerId);
    }
    const values =
      note === undefined ? rest : { ...rest, note: cleanNote(note) };
    if (moves && getSyncLedger(tx, expense.ledgerId)) {
      const { category: _category, ...row } = expense;
      mutations.softDeleteExpense(tx, id);
      mutations.insertExpense(tx, {
        ...row,
        ...values,
        id: newId(),
        updatedAt: new Date(),
      });
      return;
    }
    mutations.updateExpense(tx, id, values);
  });
}

/**
 * Moves every live expense of one category to another (a usable one: live, maybe hidden).
 * Deleted expenses keep their category. Returns how many moved.
 */
export function moveCategoryExpenses(
  fromCategoryId: string,
  toCategoryId: string,
): number {
  if (fromCategoryId === toCategoryId) return 0;
  return write(["expenses"], (tx) => {
    const { ledgerId } = getSession(tx);
    assertUsableCategory(tx, toCategoryId, ledgerId);
    return mutations.moveCategoryExpenses(
      tx,
      ledgerId,
      fromCategoryId,
      toCategoryId,
    );
  });
}

/** Soft-deletes an expense; `restoreExpense` is the Undo. */
export function deleteExpense(id: string): void {
  write(["expenses"], (tx) => {
    if (!mutations.softDeleteExpense(tx, id)) {
      throw new NotFoundError("Expense", id);
    }
  });
}

/**
 * Soft-deletes several expenses at once (the Expenses list's select mode). All or nothing:
 * if one is unknown or already deleted, none are deleted.
 */
export function deleteExpenses(ids: readonly string[]): void {
  if (ids.length === 0) return;
  write(["expenses"], (tx) => {
    for (const id of ids) {
      if (!mutations.softDeleteExpense(tx, id)) {
        throw new NotFoundError("Expense", id);
      }
    }
  });
}

export function restoreExpense(id: string): void {
  write(["expenses"], (tx) => {
    if (!mutations.restoreExpense(tx, id)) {
      throw new NotFoundError("Deleted expense", id);
    }
  });
}

/** Expenses with their category, newest first, live. */
export function useExpenses({
  from,
  to,
  categoryId,
  includeDeleted = false,
}: ExpenseQuery = {}): ExpenseWithCategory[] {
  return useLiveQuery(
    ["expenses", "categories", "settings"],
    (db) =>
      queries.listExpenses(db, getSession(db).ledgerId, {
        from,
        to,
        categoryId,
        includeDeleted,
      }),
    [from, to, categoryId, includeDeleted],
  );
}

export function useExpense(
  id: string | undefined,
): ExpenseWithCategory | undefined {
  return useLiveQuery(
    ["expenses", "categories"],
    (db) => (id ? queries.getExpense(db, id) : undefined),
    [id],
  );
}

/**
 * Whether an expense is still there, live: not deleted, and in a ledger this phone still has. False
 * without an id.
 */
export function useExpenseExists(id: string | undefined): boolean {
  return useLiveQuery(
    ["expenses", "ledgers"],
    (db) => {
      const expense = id ? queries.getExpense(db, id) : undefined;
      if (!expense || expense.deletedAt) return false;
      const ledger = getLedger(db, expense.ledgerId);
      return !!ledger && !ledger.deletedAt;
    },
    [id],
  );
}

/** How many live expenses a category has, live (0 without an id). */
export function useCategoryExpenseCount(
  categoryId: string | undefined,
): number {
  return useLiveQuery(
    ["expenses"],
    (db) =>
      categoryId
        ? queries.countCategoryExpenses(db, getSession(db).ledgerId, categoryId)
        : 0,
    [categoryId],
  );
}

/** Total spent in a date range, live. */
export function useExpenseTotal({ from, to }: DateRange = {}): Paise {
  return useLiveQuery(
    ["expenses", "settings"],
    (db) => queries.sumExpenses(db, getSession(db).ledgerId, { from, to }),
    [from, to],
  );
}
