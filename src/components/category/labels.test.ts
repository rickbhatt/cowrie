import {
  categoryCountLabel,
  categoryDeltaBadge,
  categoryShareLine,
  trendBarHeights,
} from "./labels";

describe("categoryCountLabel", () => {
  it("counts the cycle's expenses", () => {
    expect(categoryCountLabel(14)).toBe("14 expenses this cycle");
    expect(categoryCountLabel(1)).toBe("1 expense this cycle");
    expect(categoryCountLabel(0)).toBe("No expenses this cycle");
  });
});

describe("categoryShareLine", () => {
  it("shows the share of spending and of income", () => {
    expect(categoryShareLine(0.18, 0.07)).toBe(
      "18% of spending · 7% of income",
    );
  });

  it("says when there's no income or no spending", () => {
    expect(categoryShareLine(0.18, null)).toBe(
      "18% of spending · no income yet",
    );
    expect(categoryShareLine(null, 0)).toBe(
      "Nothing spent this cycle · 0% of income",
    );
  });
});

describe("categoryDeltaBadge", () => {
  it("is green when less was spent and amber when more was", () => {
    expect(
      categoryDeltaBadge({ changePaise: -44_000, ratio: -0.12 }, "vs last"),
    ).toEqual({ label: "▼ 12% vs last", tone: "success" });
    expect(
      categoryDeltaBadge({ changePaise: 20_000, ratio: 0.08 }, "vs Sep–Oct"),
    ).toEqual({ label: "▲ 8% vs Sep–Oct", tone: "warning" });
  });

  it("shows the amount when the previous cycle had nothing", () => {
    expect(
      categoryDeltaBadge({ changePaise: 324_000, ratio: null }, "vs last"),
    ).toEqual({ label: "▲ ₹3,240 vs last", tone: "warning" });
  });

  it("is neutral with no change and absent with no previous cycle", () => {
    expect(categoryDeltaBadge({ changePaise: 0, ratio: 0 }, "vs last")).toEqual(
      { label: "No change vs last", tone: "neutral" },
    );
    expect(categoryDeltaBadge(null, "vs last")).toBeNull();
  });
});

describe("trendBarHeights", () => {
  it("scales the tallest bar to the height and gives zeros a stub", () => {
    expect(trendBarHeights([4_000, 2_000, 0, 100], 84)).toEqual([84, 42, 4, 4]);
  });

  it("is all stubs with nothing spent", () => {
    expect(trendBarHeights([0, 0], 84)).toEqual([4, 4]);
    expect(trendBarHeights([], 84)).toEqual([]);
  });
});
