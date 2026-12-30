import { cycleProgress, cycleSummary } from "@/domain/analytics";

import {
  budgetBadge,
  countingMoney,
  daysLeftLabel,
  expenseMeta,
  headerSubtitle,
  heroDayLabel,
  money,
  timeGone,
  wholeRupees,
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

/** A period's timing on `today`, as an overview has it. */
function timing(startDate: string, endDate: string | null, today: string) {
  const cycle = { startDate, endDate };
  const summary = cycleSummary({ cycle, today, expenses: [], incomes: [] });
  return { cycle, summary, progress: cycleProgress(cycle, today) };
}

describe("headerSubtitle", () => {
  it("counts the days left with cycles", () => {
    const cycle = timing("2026-11-14", "2026-12-13", "2026-12-05");
    expect(headerSubtitle("cycles", cycle)).toBe("9 days left");
  });

  it.each([
    ["2026-12-01", "Starts 3 Dec"],
    ["2026-12-06", "Ends in 3 days"],
    ["2026-12-08", "Ends tomorrow"],
    ["2026-12-09", "Ends today"],
    ["2026-12-10", "Ended"],
  ])("with Cycles off, on %s: %s", (today, label) => {
    const trip = timing("2026-12-03", "2026-12-09", today);
    expect(headerSubtitle("dated", trip)).toBe(label);
  });

  it("says there's no end date, once it has started", () => {
    const at = (today: string) =>
      headerSubtitle("open-ended", timing("2026-12-03", null, today));
    expect(at("2026-12-01")).toBe("Starts 3 Dec");
    expect(at("2026-12-06")).toBe("No end date");
  });
});

describe("heroDayLabel", () => {
  it.each([
    ["2026-12-09", "2026-12-06", "Day 4 of 7"],
    ["2026-12-09", "2026-12-20", "7 days"],
    ["2026-12-03", "2026-12-20", "1 day"],
    [null, "2026-12-06", "Day 4"],
    [null, "2026-12-01", ""],
  ])("ending %s, on %s: %s", (endDate, today, label) => {
    expect(heroDayLabel(timing("2026-12-03", endDate, today))).toBe(label);
  });
});

describe("timeGone", () => {
  it("is a share of the cycle, with the marker there", () => {
    const { label, marker } = timeGone(
      "cycles",
      timing("2026-12-01", "2026-12-10", "2026-12-06"),
    );
    expect(label).toMatch(/^\d+% of cycle gone$/);
    expect(marker).toBeGreaterThan(0);
  });

  it("counts the days with Cycles off", () => {
    expect(
      timeGone("dated", timing("2026-12-03", "2026-12-09", "2026-12-06")),
    ).toEqual({ label: "4 of 7 days gone", marker: 4 / 7 });
  });

  it("has no marker before the start, after the end or with no end date", () => {
    const dated = (today: string) =>
      timeGone("dated", timing("2026-12-03", "2026-12-09", today));
    expect(dated("2026-12-01")).toEqual({
      label: "Not started yet",
      marker: undefined,
    });
    expect(dated("2026-12-10")).toEqual({ label: "Ended", marker: undefined });
    expect(
      timeGone("cycles", timing("2026-12-03", "2026-12-09", "2026-12-10")),
    ).toEqual({ label: "Cycle finished", marker: undefined });
    expect(
      timeGone("open-ended", timing("2026-12-03", null, "2026-12-06")),
    ).toEqual({ label: "", marker: undefined });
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
    expect(budgetBadge({ kind: "over", overPaise: 40 }).label).toBe(
      "Over by ₹0.40",
    );
    expect(
      budgetBadge({ kind: "on-track", projectedPaise: 2_780_049 }).label,
    ).toBe("On track for ₹27,800");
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
  it("is exact, with paise only when there are some", () => {
    expect(money(4_600_000)).toBe("₹46,000");
    expect(money(12_345)).toBe("₹123.45");
    expect(money(29_850)).toBe("₹298.50");
    expect(money(-145_000)).toBe("-₹1,450");
  });
});

describe("wholeRupees", () => {
  it("rounds an estimate to the nearest rupee", () => {
    expect(wholeRupees(12_345)).toBe("₹123");
    expect(wholeRupees(12_350)).toBe("₹124");
  });
});

describe("countingMoney", () => {
  it("counts in whole rupees and lands on the exact amount", () => {
    expect(countingMoney(6_172.4, 12_345)).toBe("₹62");
    expect(countingMoney(12_344.9, 12_345)).toBe("₹123");
    expect(countingMoney(12_345, 12_345)).toBe("₹123.45");
  });
});
