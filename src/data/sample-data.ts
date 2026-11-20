/*
 * Dev only: sample expenses (and earlier cycles) for seeing the screens with data on a device that has real
 * entries. The ids are remembered in settings so `removeSampleExpenses` takes out exactly
 * these rows and nothing the user added.
 */
import { newId } from "@/db/id";
import { SETTING_KEYS } from "@/db/models/settings.models";
import * as cycleMutations from "@/db/mutations/cycles.mutations";
import * as incomeMutations from "@/db/mutations/incomes.mutations";
import * as cycleQueries from "@/db/queries/cycles.queries";
import * as ledgerQueries from "@/db/queries/ledgers.queries";
import * as categoryQueries from "@/db/queries/categories.queries";
import * as expenseMutations from "@/db/mutations/expenses.mutations";
import * as settingMutations from "@/db/mutations/settings.mutations";
import * as settingQueries from "@/db/queries/settings.queries";
import type { Executor } from "@/db/types";
import { previousCycleBefore, type CycleRange } from "@/domain/cycles";
import { addDays, daysBetween, type CalendarDate } from "@/domain/dates";
import type { PaymentMethod } from "@/domain/entries";

import { write } from "./database";
import { useLiveQuery } from "./live-query";
import { getSession } from "./session";

type Sample = {
  note: string | null;
  category: string;
  method: PaymentMethod;
  rupees: number;
};

/** A spread of everyday spending; some without a note, a few large ones. */
const SAMPLES: readonly Sample[] = [
  { note: "Chai", category: "Food & Dining", method: "cash", rupees: 30 },
  { note: "Rapido ride", category: "Transport", method: "upi", rupees: 85 },
  {
    note: "Swiggy order",
    category: "Food & Dining",
    method: "upi",
    rupees: 420,
  },
  { note: "Netflix", category: "Subscriptions", method: "card", rupees: 199 },
  {
    note: "Big Bazaar groceries",
    category: "Groceries",
    method: "card",
    rupees: 2340,
  },
  {
    note: "Electricity bill",
    category: "Bills & Utilities",
    method: "bank",
    rupees: 1250,
  },
  { note: "Myntra t-shirt", category: "Shopping", method: "upi", rupees: 760 },
  {
    note: "Zomato dinner",
    category: "Food & Dining",
    method: "upi",
    rupees: 565,
  },
  { note: null, category: "Groceries", method: "upi", rupees: 340.5 },
  { note: "Metro recharge", category: "Transport", method: "upi", rupees: 500 },
  { note: "Pharmacy", category: "Health", method: "cash", rupees: 286 },
  {
    note: "Movie tickets",
    category: "Entertainment",
    method: "card",
    rupees: 640,
  },
  {
    note: "Coffee with Ana",
    category: "Food & Dining",
    method: "card",
    rupees: 380,
  },
  { note: null, category: "Transport", method: "cash", rupees: 60 },
  {
    note: "Mobile recharge",
    category: "Bills & Utilities",
    method: "upi",
    rupees: 299,
  },
  { note: "DMart run", category: "Groceries", method: "upi", rupees: 1875 },
  { note: "Spotify", category: "Subscriptions", method: "card", rupees: 119 },
  { note: "Petrol", category: "Transport", method: "card", rupees: 1500 },
  { note: "Vegetables", category: "Groceries", method: "cash", rupees: 145 },
  { note: "Rent", category: "Rent", method: "bank", rupees: 18000 },
  { note: "Amazon order", category: "Shopping", method: "card", rupees: 1299 },
  { note: "Lunch", category: "Food & Dining", method: "upi", rupees: 240 },
  {
    note: "Uber to airport",
    category: "Transport",
    method: "upi",
    rupees: 712,
  },
  { note: null, category: "Food & Dining", method: "upi", rupees: 95 },
];

/** Expenses per day, cycling: some days quiet, some busy. */
const PER_DAY = [2, 1, 0, 3, 1, 2, 0, 1, 2, 1];

/** How many days back the sample spreads, at most, before the current cycle's start. */
const DAYS_BACK = 45;

function readSampleIds(db: Executor): string[] {
  const raw = settingQueries.getSetting(db, SETTING_KEYS.devSampleExpenseIds);
  if (!raw) return [];
  try {
    const ids: unknown = JSON.parse(raw);
    return Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Adds about 50 sample expenses from today back ~45 days (into the previous cycle when
 * there is one), in the active ledger. Run it again to add more.
 */
export function addSampleExpenses(today: CalendarDate): number {
  return write(["expenses", "settings"], (tx) => {
    const { ledgerId, userId } = getSession(tx);
    const categories = categoryQueries.listCategories(tx, ledgerId, {
      includeHidden: false,
    });
    if (categories.length === 0) return 0;
    const categoryId = (name: string) =>
      (categories.find((c) => c.name === name) ?? categories[0]).id;

    // Never before the first cycle, so every sample lands in a cycle.
    const first = cycleQueries.listCycles(tx, ledgerId).at(-1);
    const ids = readSampleIds(tx);
    let sample = 0;
    let added = 0;
    for (let back = 0; back <= DAYS_BACK; back++) {
      const date = addDays(today, -back);
      if (first && date < first.startDate) break;
      const count = PER_DAY[back % PER_DAY.length];
      for (let i = 0; i < count; i++) {
        const s = SAMPLES[sample++ % SAMPLES.length];
        const id = newId();
        expenseMutations.insertExpense(tx, {
          id,
          ledgerId,
          createdBy: userId,
          amountPaise: Math.round(s.rupees * 100),
          date,
          categoryId: categoryId(s.category),
          paymentMethod: s.method,
          note: s.note,
        });
        ids.push(id);
        added++;
      }
    }
    settingMutations.setSetting(
      tx,
      SETTING_KEYS.devSampleExpenseIds,
      JSON.stringify(ids),
    );
    return added;
  });
}

/** Deletes every sample expense (outright, deleted ones too). Real entries are untouched. */
export function removeSampleExpenses(): number {
  return write(["expenses", "settings"], (tx) => {
    const ids = readSampleIds(tx);
    expenseMutations.purgeExpenses(tx, ids);
    settingMutations.deleteSetting(tx, SETTING_KEYS.devSampleExpenseIds);
    return ids.length;
  });
}

/** How many sample expenses there are, live. */
export function useSampleExpenseCount(): number {
  return useLiveQuery(["settings"], (db) => readSampleIds(db).length, []);
}

// ─── Sample history ─────────────────────────────────────────────────────────

/**
 * The earlier cycles the sample history adds, newest first: income in rupees (null = none)
 * and spending as a share of it. Mixed on purpose, so every history state shows: good and
 * weak savings, an overspent cycle and one without income.
 */
const HISTORY: readonly { income: number | null; spent: number }[] = [
  { income: 48000, spent: 0.64 },
  { income: 45500, spent: 0.74 },
  { income: 46000, spent: 1.04 },
  { income: 44000, spent: 0.65 },
  { income: null, spent: 21000 },
];

/** Rent on each sample cycle's first day, in rupees; the rest is spread over the days. */
const SAMPLE_RENT = 18000;

type SampleHistoryIds = {
  cycles: string[];
  incomes: string[];
  expenses: string[];
};

const emptyHistory = (): SampleHistoryIds => ({
  cycles: [],
  incomes: [],
  expenses: [],
});

function readSampleHistory(db: Executor): SampleHistoryIds {
  const raw = settingQueries.getSetting(db, SETTING_KEYS.devSampleHistory);
  if (!raw) return emptyHistory();
  try {
    const parsed = JSON.parse(raw) as Partial<SampleHistoryIds>;
    const strings = (v: unknown) =>
      Array.isArray(v) ? v.filter((id) => typeof id === "string") : [];
    return {
      cycles: strings(parsed.cycles),
      incomes: strings(parsed.incomes),
      expenses: strings(parsed.expenses),
    };
  } catch {
    return emptyHistory();
  }
}

/**
 * Adds five cycles before the first one, each with income (one without) and about a
 * cycle's worth of everyday spending, so Cycle history, the picker and the trend charts
 * have something to show. Run it again to go further back. Returns the cycles added.
 */
export function addSampleHistory(): number {
  return write(["cycles", "incomes", "expenses", "settings"], (tx) => {
    const { ledgerId, userId } = getSession(tx);
    const ledger = ledgerQueries.getLedger(tx, ledgerId);
    const first = cycleQueries.listCycles(tx, ledgerId).at(-1);
    const categories = categoryQueries.listCategories(tx, ledgerId, {
      includeHidden: false,
    });
    if (!ledger || !first || categories.length === 0) return 0;
    const categoryId = (name: string) =>
      (categories.find((c) => c.name === name) ?? categories[0]).id;
    const everyday = SAMPLES.filter((s) => s.category !== "Rent");

    const ids = readSampleHistory(tx);
    let next: CycleRange = first;
    for (const { income, spent } of HISTORY) {
      const range = previousCycleBefore(next, ledger.cycleStartDay);
      next = range;
      const cycleId = newId();
      cycleMutations.insertCycles(tx, [
        { id: cycleId, ledgerId, budgetPaise: null, ...range },
      ]);
      ids.cycles.push(cycleId);

      if (income !== null) {
        const incomeId = newId();
        incomeMutations.insertIncome(tx, {
          id: incomeId,
          ledgerId,
          createdBy: userId,
          amountPaise: income * 100,
          date: range.startDate,
          note: "Sample income",
        });
        ids.incomes.push(incomeId);
      }

      // Rent first, then everyday spending scaled so the cycle lands on its target.
      const target = income !== null ? Math.round(income * spent) : spent;
      const days = daysBetween(range.startDate, range.endDate) + 1;
      const picks: { date: CalendarDate; sample: Sample }[] = [];
      let sample = 0;
      for (let day = 0; day < days; day++) {
        for (let i = 0; i < PER_DAY[day % PER_DAY.length]; i++) {
          picks.push({
            date: addDays(range.startDate, day),
            sample: everyday[sample++ % everyday.length],
          });
        }
      }
      const raw = picks.reduce((sum, p) => sum + p.sample.rupees, 0);
      const scale = raw > 0 ? (target - SAMPLE_RENT) / raw : 0;
      const rows = [
        {
          date: range.startDate,
          sample: SAMPLES.find((s) => s.category === "Rent")!,
          rupees: SAMPLE_RENT,
        },
        ...picks.map((p) => ({
          ...p,
          rupees: Math.max(10, Math.round(p.sample.rupees * scale)),
        })),
      ];
      for (const row of rows) {
        const id = newId();
        expenseMutations.insertExpense(tx, {
          id,
          ledgerId,
          createdBy: userId,
          amountPaise: row.rupees * 100,
          date: row.date,
          categoryId: categoryId(row.sample.category),
          paymentMethod: row.sample.method,
          note: row.sample.note,
        });
        ids.expenses.push(id);
      }
    }
    settingMutations.setSetting(
      tx,
      SETTING_KEYS.devSampleHistory,
      JSON.stringify(ids),
    );
    return HISTORY.length;
  });
}

/** Deletes the sample history's cycles, incomes and expenses outright. Returns the cycles. */
export function removeSampleHistory(): number {
  return write(["cycles", "incomes", "expenses", "settings"], (tx) => {
    const ids = readSampleHistory(tx);
    expenseMutations.purgeExpenses(tx, ids.expenses);
    incomeMutations.purgeIncomes(tx, ids.incomes);
    cycleMutations.purgeCycles(tx, ids.cycles);
    settingMutations.deleteSetting(tx, SETTING_KEYS.devSampleHistory);
    return ids.cycles.length;
  });
}

/** How many sample cycles there are, live. */
export function useSampleHistoryCount(): number {
  return useLiveQuery(
    ["settings"],
    (db) => readSampleHistory(db).cycles.length,
    [],
  );
}
