import {
  findCategoryByName,
  nextCategoryColor,
  quickCategories,
} from "./categories";

const cat = (id: string, color = "teal") => ({ id, name: id, color });
const ALL = [cat("food"), cat("groc"), cat("trans"), cat("rent")];
const ids = (list: readonly { id: string }[]) => list.map((c) => c.id);

describe("quickCategories", () => {
  it("falls back to the display order with no history", () => {
    expect(ids(quickCategories(ALL, [], null))).toEqual(["food", "groc"]);
  });

  it("puts the most recently used first", () => {
    expect(ids(quickCategories(ALL, ["rent", "trans"], null))).toEqual([
      "rent",
      "trans",
    ]);
  });

  it("tops up one recent with the display order, skipping repeats", () => {
    expect(ids(quickCategories(ALL, ["groc"], null))).toEqual(["groc", "food"]);
  });

  it("skips recent ids that aren't pickable (hidden or deleted)", () => {
    expect(ids(quickCategories(ALL, ["gone", "trans"], null))).toEqual([
      "trans",
      "food",
    ]);
  });

  it("keeps a selected category in the row", () => {
    expect(ids(quickCategories(ALL, ["food", "groc"], "groc"))).toEqual([
      "food",
      "groc",
    ]);
    expect(ids(quickCategories(ALL, ["food", "groc"], "rent"))).toEqual([
      "food",
      "rent",
    ]);
  });

  it("ignores a selected id that isn't pickable", () => {
    expect(ids(quickCategories(ALL, [], "gone"))).toEqual(["food", "groc"]);
  });

  it("handles fewer categories than slots, and other counts", () => {
    expect(ids(quickCategories([cat("solo")], [], "solo"))).toEqual(["solo"]);
    expect(quickCategories([], ["x"], "x")).toEqual([]);
    expect(ids(quickCategories(ALL, [], null, 3))).toEqual([
      "food",
      "groc",
      "trans",
    ]);
    expect(quickCategories(ALL, [], "rent", 0)).toEqual([]);
  });
});

describe("nextCategoryColor", () => {
  const PALETTE = ["orange", "teal", "blue"] as const;

  it("picks the first unused hue", () => {
    expect(nextCategoryColor([], PALETTE)).toBe("orange");
    expect(nextCategoryColor([cat("a", "orange")], PALETTE)).toBe("teal");
    expect(
      nextCategoryColor([cat("a", "orange"), cat("b", "teal")], PALETTE),
    ).toBe("blue");
  });

  it("picks the least used hue once all are taken, earliest on a tie", () => {
    const used = [
      cat("a", "orange"),
      cat("b", "teal"),
      cat("c", "blue"),
      cat("d", "orange"),
    ];
    expect(nextCategoryColor(used, PALETTE)).toBe("teal");
    expect(nextCategoryColor(used.slice(0, 3), PALETTE)).toBe("orange");
  });

  it("ignores colours outside the palette", () => {
    expect(nextCategoryColor([cat("a", "mystery")], PALETTE)).toBe("orange");
  });

  it("rejects an empty palette", () => {
    expect(() => nextCategoryColor([], [])).toThrow(RangeError);
  });
});

describe("findCategoryByName", () => {
  const list = [
    { id: "1", name: "Groceries", color: "teal" },
    { id: "2", name: "Pets", color: "blue" },
  ];

  it("matches trimmed names in any case", () => {
    expect(findCategoryByName(list, "  groceries ")?.id).toBe("1");
    expect(findCategoryByName(list, "PETS")?.id).toBe("2");
  });

  it("finds nothing for a new or blank name", () => {
    expect(findCategoryByName(list, "Fuel")).toBeUndefined();
    expect(findCategoryByName(list, "   ")).toBeUndefined();
  });
});
