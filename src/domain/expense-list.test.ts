import type { ExpenseFilters, ListedExpense } from "@/types";

import {
  filterExpenses,
  groupByDay,
  hasAmountFilter,
  hasFilters,
  matchesFilters,
  matchesSearch,
  NO_FILTERS,
  totalPaise,
} from "./expense-list";

let nextId = 1;

function expense(
  overrides: Partial<ListedExpense> & { categoryName?: string } = {},
): ListedExpense & { id: number } {
  const { categoryName = "Food & Dining", ...rest } = overrides;
  return {
    id: nextId++,
    amountPaise: 10_000,
    date: "2026-11-16",
    note: null,
    paymentMethod: "upi",
    categoryId: "food",
    category: { name: categoryName },
    ...rest,
  };
}

const filters = (f: Partial<ExpenseFilters>): ExpenseFilters => ({
  ...NO_FILTERS,
  ...f,
});

describe("hasFilters / hasAmountFilter", () => {
  it("is false with nothing set", () => {
    expect(hasFilters(NO_FILTERS)).toBe(false);
    expect(hasAmountFilter(NO_FILTERS)).toBe(false);
  });

  it("is true with any filter set", () => {
    expect(hasFilters(filters({ categoryIds: ["food"] }))).toBe(true);
    expect(hasFilters(filters({ paymentMethods: ["cash"] }))).toBe(true);
    expect(hasFilters(filters({ minPaise: 0 }))).toBe(true);
    expect(hasAmountFilter(filters({ maxPaise: 50_000 }))).toBe(true);
  });
});

describe("matchesSearch", () => {
  const swiggy = expense({ note: "Swiggy order" });

  it("matches everything with a blank search", () => {
    expect(matchesSearch(swiggy, "")).toBe(true);
    expect(matchesSearch(swiggy, "   ")).toBe(true);
  });

  it("matches the note or the category name, ignoring case", () => {
    expect(matchesSearch(swiggy, "SWIGGY")).toBe(true);
    expect(matchesSearch(swiggy, "dining")).toBe(true);
    expect(matchesSearch(swiggy, "zomato")).toBe(false);
  });

  it("needs every word, in any order and across fields", () => {
    expect(matchesSearch(swiggy, "order swig")).toBe(true);
    expect(matchesSearch(swiggy, "  food   order ")).toBe(true);
    expect(matchesSearch(swiggy, "swiggy groceries")).toBe(false);
  });

  it("searches the category of an expense without a note", () => {
    const ride = expense({ categoryName: "Transport" });
    expect(matchesSearch(ride, "trans")).toBe(true);
    expect(matchesSearch(ride, "null")).toBe(false);
  });
});

describe("matchesFilters", () => {
  const e = expense({ amountPaise: 50_000, paymentMethod: "card" });

  it("matches anything with no filters", () => {
    expect(matchesFilters(e, NO_FILTERS)).toBe(true);
  });

  it("matches any of the chosen categories and payment methods", () => {
    expect(matchesFilters(e, filters({ categoryIds: ["bills", "food"] }))).toBe(
      true,
    );
    expect(matchesFilters(e, filters({ categoryIds: ["bills"] }))).toBe(false);
    expect(
      matchesFilters(e, filters({ paymentMethods: ["upi", "card"] })),
    ).toBe(true);
    expect(matchesFilters(e, filters({ paymentMethods: ["cash"] }))).toBe(
      false,
    );
  });

  it("includes both ends of the amount range", () => {
    expect(matchesFilters(e, filters({ minPaise: 50_000 }))).toBe(true);
    expect(matchesFilters(e, filters({ maxPaise: 50_000 }))).toBe(true);
    expect(matchesFilters(e, filters({ minPaise: 50_001 }))).toBe(false);
    expect(matchesFilters(e, filters({ maxPaise: 49_999 }))).toBe(false);
    expect(
      matchesFilters(e, filters({ minPaise: 10_000, maxPaise: 90_000 })),
    ).toBe(true);
  });

  it("matches nothing when the minimum is above the maximum", () => {
    expect(
      matchesFilters(e, filters({ minPaise: 90_000, maxPaise: 10_000 })),
    ).toBe(false);
  });
});

describe("filterExpenses", () => {
  const chai = expense({
    note: "Chai",
    amountPaise: 3_000,
    paymentMethod: "cash",
  });
  const ride = expense({
    note: "Rapido ride",
    amountPaise: 8_500,
    categoryId: "transport",
    categoryName: "Transport",
  });
  const swiggy = expense({ note: "Swiggy order", amountPaise: 42_000 });
  const list = [chai, ride, swiggy];

  it("returns everything with no search and no filters", () => {
    expect(filterExpenses(list, "", NO_FILTERS)).toEqual(list);
  });

  it("combines the search with every filter, keeping the order", () => {
    const upi = filters({ paymentMethods: ["upi"] });
    expect(filterExpenses(list, "", upi)).toEqual([ride, swiggy]);
    expect(filterExpenses(list, "food", upi)).toEqual([swiggy]);
    expect(
      filterExpenses(list, "", {
        ...upi,
        categoryIds: ["food"],
        maxPaise: 10_000,
      }),
    ).toEqual([]);
    expect(
      filterExpenses(
        list,
        "",
        filters({ categoryIds: ["food"], maxPaise: 10_000 }),
      ),
    ).toEqual([chai]);
  });
});

describe("totalPaise", () => {
  it("adds up amounts", () => {
    expect(totalPaise([])).toBe(0);
    expect(
      totalPaise([
        expense({ amountPaise: 3_000 }),
        expense({ amountPaise: 8_550 }),
      ]),
    ).toBe(11_550);
  });
});

describe("groupByDay", () => {
  it("is empty for no expenses", () => {
    expect(groupByDay([])).toEqual([]);
  });

  it("groups consecutive days with their totals, keeping the order", () => {
    const a = expense({ date: "2026-11-16", amountPaise: 3_000 });
    const b = expense({ date: "2026-11-16", amountPaise: 8_500 });
    const c = expense({ date: "2026-11-15", amountPaise: 42_000 });
    const d = expense({ date: "2026-11-13", amountPaise: 125_000 });

    expect(groupByDay([a, b, c, d])).toEqual([
      { date: "2026-11-16", totalPaise: 11_500, expenses: [a, b] },
      { date: "2026-11-15", totalPaise: 42_000, expenses: [c] },
      { date: "2026-11-13", totalPaise: 125_000, expenses: [d] },
    ]);
  });
});
