import { cyclePickerSubtitle, cycleSpentCaption } from "./labels";

describe("cyclePickerSubtitle", () => {
  it.each([
    [25, "Starts on the 25th · newest first"],
    [1, "Starts on the 1st · newest first"],
    [31, "Starts on the 31st · newest first"],
  ])("day %i → %s", (day, label) => {
    expect(cyclePickerSubtitle(day)).toBe(label);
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

  it("never divides by zero without income", () => {
    expect(cycleSpentCaption(500_000, null)).toBe("Spent ₹5,000 · No income");
    expect(cycleSpentCaption(0, null)).toBe("Spent ₹0 · No income");
  });
});
