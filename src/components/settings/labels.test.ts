import {
  budgetValue,
  categoriesRowCaption,
  cycleCountLabel,
  cycleRowCaption,
  incomeBudgetRowCaption,
  repeatValue,
  thisCycleLabel,
  versionLabel,
} from "./labels";

describe("settings row values", () => {
  it("says how cycles repeat", () => {
    expect(repeatValue({ kind: "monthly", monthDay: 25 })).toBe("Monthly");
    expect(repeatValue({ kind: "days", days: 45 })).toBe("Every 45 days");
    expect(repeatValue({ kind: "days", days: 1 })).toBe("Every 1 day");
  });

  it("shows a budget, or Not set", () => {
    expect(budgetValue(3_000_000)).toBe("₹30,000");
    expect(budgetValue(12_500_000)).toBe("₹1,25,000");
    expect(budgetValue(null)).toBe("Not set");
  });

  it("labels this cycle with its dates", () => {
    expect(
      thisCycleLabel({ startDate: "2026-10-25", endDate: "2026-11-24" }),
    ).toBe("This cycle · 25 Oct – 24 Nov");
  });

  it("prefixes the version", () => {
    expect(versionLabel("1.0.0")).toBe("v1.0.0");
    expect(versionLabel(undefined)).toBe("");
  });
});

describe("Settings hub captions", () => {
  it("sums up the cycle", () => {
    expect(
      cycleRowCaption(
        { startDate: "2026-10-25", endDate: "2026-11-24" },
        { kind: "monthly", monthDay: 25 },
      ),
    ).toBe("25 Oct – 24 Nov · Repeats monthly");
    expect(cycleRowCaption(undefined, { kind: "days", days: 45 })).toBe(
      "Repeats every 45 days",
    );
    expect(cycleRowCaption(undefined, undefined)).toBe("");
  });

  it("sums up this cycle's income and budget", () => {
    expect(incomeBudgetRowCaption(4_600_000, 3_000_000)).toBe(
      "Income ₹46,000 · Budget ₹30,000",
    );
    expect(incomeBudgetRowCaption(0, null)).toBe("Income ₹0 · No budget");
  });

  it("counts categories and hidden ones", () => {
    expect(categoriesRowCaption(9, 0)).toBe("9 categories");
    expect(categoriesRowCaption(9, 2)).toBe("9 categories · 2 hidden");
    expect(categoriesRowCaption(1, 0)).toBe("1 category");
  });

  it("counts cycles", () => {
    expect(cycleCountLabel(1)).toBe("1 cycle");
    expect(cycleCountLabel(5)).toBe("5 cycles");
  });
});
