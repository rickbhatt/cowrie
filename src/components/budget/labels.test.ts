import {
  budgetHelper,
  budgetSaveLabel,
  budgetSavedMessage,
  budgetSheetBadge,
} from "./labels";

describe("budgetSheetBadge", () => {
  it("shows just what's spent without a budget", () => {
    expect(budgetSheetBadge({ kind: "none" }, 1_840_000)).toEqual({
      label: "₹18,400 spent",
      tone: "neutral",
    });
  });

  it("adds where spending stands against the budget, with its tone", () => {
    expect(
      budgetSheetBadge(
        { kind: "on-track", projectedPaise: 2_780_000 },
        1_840_000,
      ),
    ).toEqual({
      label: "₹18,400 spent · on track for ₹27,800",
      tone: "success",
    });
    expect(
      budgetSheetBadge(
        { kind: "heading-over", projectedPaise: 3_120_000 },
        1_840_000,
      ),
    ).toEqual({
      label: "₹18,400 spent · heading to ₹31,200",
      tone: "warning",
    });
    expect(
      budgetSheetBadge({ kind: "over", overPaise: 145_000 }, 3_145_000),
    ).toEqual({ label: "₹31,450 spent · over by ₹1,450", tone: "destructive" });
    expect(
      budgetSheetBadge({ kind: "under", underPaise: 200_000 }, 2_800_000),
    ).toEqual({ label: "₹28,000 spent · under by ₹2,000", tone: "success" });
    expect(budgetSheetBadge({ kind: "not-enough-data" }, 50_000)).toEqual({
      label: "₹500 spent · not enough data yet",
      tone: "neutral",
    });
  });
});

describe("budgetSaveLabel", () => {
  it("saves a typed amount", () => {
    expect(budgetSaveLabel(3_000_000, null)).toBe("Save budget");
    expect(budgetSaveLabel(3_000_000, 2_500_000)).toBe("Save budget");
  });

  it("removes a set budget once the amount is cleared", () => {
    expect(budgetSaveLabel(null, 2_500_000)).toBe("Remove budget");
  });

  it("has nothing to do with no amount and no budget", () => {
    expect(budgetSaveLabel(null, null)).toBeNull();
  });
});

describe("budgetSavedMessage", () => {
  it("says whether the budget was saved or removed", () => {
    expect(budgetSavedMessage(3_000_000)).toBe("Budget saved");
    expect(budgetSavedMessage(null)).toBe("Budget removed");
  });
});

it("explains that a budget only warns", () => {
  expect(budgetHelper(true)).toMatch(/soft ceiling.*against income/);
  expect(budgetHelper(false)).toMatch(/soft ceiling/);
  expect(budgetHelper(false)).not.toMatch(/income/);
});
