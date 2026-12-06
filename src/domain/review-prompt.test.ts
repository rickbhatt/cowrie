import type { ReviewPromptState } from "@/types";

import { shouldAskForReview } from "./review-prompt";

const TODAY = "2026-12-20";

/** A settled user who was never asked: every condition holds. */
const settled: ReviewPromptState = {
  firstLaunch: "2026-12-01",
  expenseCount: 40,
  lastAskedOn: null,
  askCount: 0,
};

describe("shouldAskForReview", () => {
  it("asks a settled user who was never asked", () => {
    expect(shouldAskForReview(settled, TODAY)).toBe(true);
  });

  it("waits 10 days from the first launch", () => {
    expect(
      shouldAskForReview({ ...settled, firstLaunch: "2026-12-11" }, TODAY),
    ).toBe(false);
    // Day 10 exactly.
    expect(
      shouldAskForReview({ ...settled, firstLaunch: "2026-12-10" }, TODAY),
    ).toBe(true);
  });

  it("waits for 20 expenses", () => {
    expect(shouldAskForReview({ ...settled, expenseCount: 19 }, TODAY)).toBe(
      false,
    );
    expect(shouldAskForReview({ ...settled, expenseCount: 20 }, TODAY)).toBe(
      true,
    );
  });

  it("leaves 30 days between asks", () => {
    const asked = { ...settled, askCount: 1 };
    expect(
      shouldAskForReview({ ...asked, lastAskedOn: "2026-11-21" }, TODAY),
    ).toBe(false);
    expect(
      shouldAskForReview({ ...asked, lastAskedOn: "2026-11-20" }, TODAY),
    ).toBe(true);
  });

  it("asks 3 times at most", () => {
    const long = { ...settled, lastAskedOn: "2026-01-01" };
    expect(shouldAskForReview({ ...long, askCount: 2 }, TODAY)).toBe(true);
    expect(shouldAskForReview({ ...long, askCount: 3 }, TODAY)).toBe(false);
  });
});
