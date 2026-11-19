import {
  budgetBadge,
  daysLeftLabel,
  expenseMeta,
  leftLabel,
  money,
} from "./labels";

describe("daysLeftLabel", () => {
  it("counts the days left, with the last day named", () => {
    expect(daysLeftLabel("running", 9)).toBe("9 days left");
    expect(daysLeftLabel("running", 2)).toBe("2 days left");
    expect(daysLeftLabel("running", 1)).toBe("Last day");
  });

  it("says finished for a past cycle", () => {
    expect(daysLeftLabel("finished", 0)).toBe("Finished");
  });
});

describe("leftLabel", () => {
  it("is 'Left so far' while running and 'Saved' once finished", () => {
    expect(leftLabel("running")).toBe("Left so far");
    expect(leftLabel("finished")).toBe("Saved");
  });
});

describe("budgetBadge", () => {
  it("labels each budget state with its tone", () => {
    expect(budgetBadge({ kind: "none" })).toEqual({
      label: "Set budget",
      tone: "brand",
    });
    expect(
      budgetBadge({ kind: "on-track", projectedPaise: 2_780_000 }),
    ).toEqual({ label: "On track for ₹27,800", tone: "success" });
    expect(
      budgetBadge({ kind: "heading-over", projectedPaise: 3_120_000 }),
    ).toEqual({ label: "Heading to ₹31,200", tone: "warning" });
    expect(budgetBadge({ kind: "over", overPaise: 145_000 })).toEqual({
      label: "Over by ₹1,450",
      tone: "destructive",
    });
    expect(budgetBadge({ kind: "not-enough-data" })).toEqual({
      label: "Not enough data yet",
      tone: "neutral",
    });
    expect(budgetBadge({ kind: "under", underPaise: 200_000 })).toEqual({
      label: "Under by ₹2,000",
      tone: "success",
    });
  });
});

describe("expenseMeta", () => {
  it("joins the relative day and the payment method label", () => {
    expect(expenseMeta("2026-11-16", "2026-11-16", "cash")).toBe(
      "Today · Cash",
    );
    expect(expenseMeta("2026-11-15", "2026-11-16", "upi")).toBe(
      "Yesterday · UPI",
    );
    expect(expenseMeta("2026-11-14", "2026-11-16", "card")).toBe(
      "14 Nov · Card",
    );
  });
});

describe("money", () => {
  it("rounds to whole rupees with Indian grouping", () => {
    expect(money(4_600_000)).toBe("₹46,000");
    expect(money(12_345)).toBe("₹123");
    expect(money(-145_000)).toBe("-₹1,450");
  });
});
