import {
  cyclePickerSubtitle,
  cycleRepeatLabel,
  cycleSpentCaption,
  historyRateBadge,
  historyTotalLabel,
  savingsTone,
} from "./labels";

describe("cycleRepeatLabel / cyclePickerSubtitle", () => {
  it("says how cycles repeat", () => {
    expect(cycleRepeatLabel({ kind: "monthly", monthDay: 25 })).toBe(
      "Repeats monthly",
    );
    expect(cycleRepeatLabel({ kind: "days", days: 45 })).toBe(
      "Repeats every 45 days",
    );
    expect(cycleRepeatLabel({ kind: "days", days: 1 })).toBe(
      "Repeats every 1 day",
    );
  });

  it("puts it in the picker's subtitle", () => {
    expect(cyclePickerSubtitle({ kind: "monthly", monthDay: 1 })).toBe(
      "Repeats monthly · newest first",
    );
    expect(cyclePickerSubtitle({ kind: "days", days: 33 })).toBe(
      "Repeats every 33 days · newest first",
    );
    expect(cyclePickerSubtitle(undefined)).toBe("Newest first");
  });
});

describe("cycleSpentCaption", () => {
  it("shows spending as a share of income", () => {
    expect(cycleSpentCaption(1_840_000, 0.4)).toBe(
      "Spent ₹18,400 · 40% of income",
    );
  });

  it("shows more than all of the income when overspent", () => {
    expect(cycleSpentCaption(5_600_000, 1.12)).toBe(
      "Spent ₹56,000 · 112% of income",
    );
  });

  it("never reads as 100% when a little over or under", () => {
    expect(cycleSpentCaption(6_526_800, 6_526_800 / 6_499_100)).toBe(
      "Spent ₹65,268 · 101% of income",
    );
    expect(cycleSpentCaption(4_980_000, 0.996)).toBe(
      "Spent ₹49,800 · 99% of income",
    );
  });

  it("never divides by zero without income", () => {
    expect(cycleSpentCaption(500_000, null)).toBe("Spent ₹5,000 · No income");
    expect(cycleSpentCaption(0, null)).toBe("Spent ₹0 · No income");
  });
});

describe("historyRateBadge", () => {
  const item = (
    status: "running" | "finished",
    income: number,
    spent: number,
  ) => ({ status, incomePaise: income * 100, spentPaise: spent * 100 });

  it("shows a finished cycle's savings rate", () => {
    expect(historyRateBadge(item("finished", 48000, 30800))).toEqual({
      label: "36% saved",
      tone: "success",
    });
  });

  it("says 'so far' for the running cycle", () => {
    expect(historyRateBadge(item("running", 46000, 18400))).toEqual({
      label: "60% so far",
      tone: "success",
    });
  });

  it("is amber below 30%", () => {
    expect(historyRateBadge(item("finished", 46000, 33900))).toEqual({
      label: "26% saved",
      tone: "warning",
    });
  });

  it("shows the overspend as an amount", () => {
    expect(historyRateBadge(item("finished", 10000, 11200))).toEqual({
      label: "Overspent ₹1,200",
      tone: "destructive",
    });
  });

  it("says 0% saved when spending matched the income", () => {
    expect(historyRateBadge(item("finished", 10000, 10000)).label).toBe(
      "0% saved",
    );
  });

  it("has no rate without income", () => {
    expect(historyRateBadge(item("finished", 0, 5000))).toEqual({
      label: "No income",
      tone: "neutral",
    });
    expect(historyRateBadge(item("running", 0, 0))).toEqual({
      label: "No income yet",
      tone: "neutral",
    });
  });
});

describe("savingsTone", () => {
  it.each([
    [0.32, "success"],
    [0.3, "success"],
    [0.29, "warning"],
    [0, "warning"],
    [-0.1, "destructive"],
  ] as const)("%d → %s", (rate, tone) => {
    expect(savingsTone(rate)).toBe(tone);
  });
});

describe("historyTotalLabel", () => {
  it.each([
    [5, "Saved, 5 cycles"],
    [1, "Saved, 1 cycle"],
    [0, "Saved"],
  ])("%i → %s", (count, label) => {
    expect(historyTotalLabel("Saved", count)).toBe(label);
  });
});

it("names spending instead with Income off", () => {
  expect(historyTotalLabel("Spent", 2)).toBe("Spent, 2 cycles");
  expect(cycleSpentCaption(1_840_000, null, false)).toBe("Spent ₹18,400");
});
