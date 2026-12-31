import { newId } from "@/db/id";
import * as mutations from "@/db/mutations/incomes.mutations";
import * as queries from "@/db/queries/incomes.queries";
import { getLedger } from "@/db/queries/ledgers.queries";
import { getSyncLedger } from "@/db/queries/sync.queries";
import type {
  DateRange,
  Executor,
  Income,
  IncomeInput,
  IncomeQuery,
  Paise,
} from "@/types";

import { getDatabase, write } from "./database";
import { assertAmount, assertDate, cleanNote, NotFoundError } from "./errors";
import { readMemberLedger } from "./ledgers";
import { useLiveQuery } from "./live-query";
import { getSession } from "./session";

/** A ledger picked for an income: income can't go to one that has Income off. */
function assertIncomeLedger(db: Executor, id: string): void {
  if (!readMemberLedger(db, id).tracksIncome) {
    throw new Error(`Ledger ${id} doesn't track income`);
  }
}

export function listIncomes(query?: IncomeQuery): Income[] {
  const db = getDatabase();
  return queries.listIncomes(db, getSession(db).ledgerId, query);
}

/** One income, deleted or not. */
export function getIncome(id: string): Income | undefined {
  return queries.getIncome(getDatabase(), id);
}

/** Total income in a date range, in paise. A cycle's income is this over its dates. */
export function sumIncomes(range?: DateRange): Paise {
  const db = getDatabase();
  return queries.sumIncomes(db, getSession(db).ledgerId, range);
}

/** Records an income in the active ledger, or in `ledgerId`. Returns its id. */
export function addIncome(input: IncomeInput): string {
  assertAmount(input.amountPaise);
  assertDate(input.date);
  const id = newId();
  write(["incomes"], (tx) => {
    const session = getSession(tx);
    const { userId } = session;
    const ledgerId = input.ledgerId ?? session.ledgerId;
    if (input.ledgerId) assertIncomeLedger(tx, input.ledgerId);
    mutations.insertIncome(tx, {
      id,
      ledgerId,
      createdBy: userId,
      amountPaise: input.amountPaise,
      date: input.date,
      note: cleanNote(input.note),
    });
  });
  return id;
}

/**
 * Edits an income. Changing its date moves it to that date's cycle; it can change ledger too
 * (out of a shared one it becomes a new income, like `updateExpense`).
 */
export function updateIncome(id: string, changes: Partial<IncomeInput>): void {
  if (changes.amountPaise !== undefined) assertAmount(changes.amountPaise);
  if (changes.date !== undefined) assertDate(changes.date);
  const { note, ...rest } = changes;
  const values = note === undefined ? rest : { ...rest, note: cleanNote(note) };
  write(["incomes"], (tx) => {
    const income = queries.getIncome(tx, id);
    if (!income) throw new NotFoundError("Income", id);
    if (rest.ledgerId !== undefined && rest.ledgerId !== income.ledgerId) {
      assertIncomeLedger(tx, rest.ledgerId);
      if (getSyncLedger(tx, income.ledgerId)) {
        mutations.softDeleteIncome(tx, id);
        mutations.insertIncome(tx, {
          ...income,
          ...values,
          id: newId(),
          updatedAt: new Date(),
        });
        return;
      }
    }
    mutations.updateIncome(tx, id, values);
  });
}

/** Soft-deletes an income; `restoreIncome` is the Undo. */
export function deleteIncome(id: string): void {
  write(["incomes"], (tx) => {
    if (!mutations.softDeleteIncome(tx, id)) {
      throw new NotFoundError("Income", id);
    }
  });
}

export function restoreIncome(id: string): void {
  write(["incomes"], (tx) => {
    if (!mutations.restoreIncome(tx, id)) {
      throw new NotFoundError("Deleted income", id);
    }
  });
}

/** Incomes, newest first, live. */
export function useIncomes({
  from,
  to,
  includeDeleted = false,
}: IncomeQuery = {}): Income[] {
  return useLiveQuery(
    ["incomes", "settings"],
    (db) =>
      queries.listIncomes(db, getSession(db).ledgerId, {
        from,
        to,
        includeDeleted,
      }),
    [from, to, includeDeleted],
  );
}

export function useIncome(id: string | undefined): Income | undefined {
  return useLiveQuery(
    ["incomes"],
    (db) => (id ? queries.getIncome(db, id) : undefined),
    [id],
  );
}

/**
 * Whether an income is still there, live: not deleted, and in a ledger this phone still has. False
 * without an id.
 */
export function useIncomeExists(id: string | undefined): boolean {
  return useLiveQuery(
    ["incomes", "ledgers"],
    (db) => {
      const income = id ? queries.getIncome(db, id) : undefined;
      if (!income || income.deletedAt) return false;
      const ledger = getLedger(db, income.ledgerId);
      return !!ledger && !ledger.deletedAt;
    },
    [id],
  );
}

/** Total income in a date range, live. */
export function useIncomeTotal({ from, to }: DateRange = {}): Paise {
  return useLiveQuery(
    ["incomes", "settings"],
    (db) => queries.sumIncomes(db, getSession(db).ledgerId, { from, to }),
    [from, to],
  );
}
