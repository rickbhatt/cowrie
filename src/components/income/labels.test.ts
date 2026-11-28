import type { ListedIncome } from "@/types";

import {
  deleteIncomeDescription,
  emptyIncomeDescription,
  incomeCountLabel,
  incomeMenuLabel,
  incomeRowText,
  incomeSheetTitle,
  incomeTitle,
} from "./labels";

const income = (overrides: Partial<ListedIncome> = {}): ListedIncome => ({
  amountPaise: 4_000_000,
  date: "2026-10-25",
  note: "Salary",
  ...overrides,
});

describe("incomeTitle", () => {
  it("is the note, or 'Income' without one", () => {
    expect(incomeTitle({ note: "Freelance logo design" })).toBe(
      "Freelance logo design",
    );
    expect(incomeTitle({ note: null })).toBe("Income");
    expect(incomeTitle({ note: "   " })).toBe("Income");
  });
});

describe("incomeRowText", () => {
  it("shows the note over the date, with a signed amount", () => {
    expect(incomeRowText(income())).toEqual({
      title: "Salary",
      subtitle: "25 Oct",
      amount: "+₹40,000",
    });
  });

  it("keeps paise and Indian grouping", () => {
    expect(
      incomeRowText(income({ amountPaise: 12_500_050, note: null })),
    ).toEqual({ title: "Income", subtitle: "25 Oct", amount: "+₹1,25,000.50" });
  });
});

describe("incomeCountLabel", () => {
  it("counts entries", () => {
    expect(incomeCountLabel(1)).toBe("1 entry");
    expect(incomeCountLabel(3)).toBe("3 entries");
  });
});

describe("deleteIncomeDescription", () => {
  it("names the income, amount and day", () => {
    expect(deleteIncomeDescription(income())).toBe(
      "Salary · ₹40,000 on Sun, 25 Oct will be removed from this cycle.",
    );
  });
});

describe("incomeMenuLabel", () => {
  it("speaks the title", () => {
    expect(incomeMenuLabel({ note: null })).toBe("More options for Income");
  });
});

describe("emptyIncomeDescription", () => {
  it("asks for income in a running cycle and explains a finished one", () => {
    expect(emptyIncomeDescription(false)).toMatch(/^Income is the baseline/);
    expect(emptyIncomeDescription(true)).toMatch(/^No income was added/);
  });
});

describe("incomeSheetTitle", () => {
  it("names each step", () => {
    expect(incomeSheetTitle("entry", false)).toBe("Add income");
    expect(incomeSheetTitle("entry", true)).toBe("Edit income");
    expect(incomeSheetTitle("date", true)).toBe("Pick a date");
  });
});
