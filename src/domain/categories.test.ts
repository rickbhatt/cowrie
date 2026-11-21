import {
  findCategoryByName,
  moveItem,
  nextCategoryColor,
  nextCategoryIcon,
  quickCategories,
} from "./categories";

const cat = (id: string, color = "teal") => ({ id, name: id, color });
const ALL = [cat("food"), cat("groc"), cat("trans"), cat("rent")];
const ids = (list: readonly { id: string }[]) => list.map((c) => c.id);

describe("quickCategories", () => {
  it("falls back to the display order with no history", () => {
    expect(ids(quickCategories(ALL, [], null))).toEqual([
      "food",
      "groc",
      "trans",
    ]);
  });

  it("puts the most recently used first", () => {
    expect(ids(quickCategories(ALL, ["rent", "trans"], null))).toEqual([
      "rent",
      "trans",
      "food",
    ]);
  });

  it("tops up one recent with the display order, skipping repeats", () => {
    expect(ids(quickCategories(ALL, ["groc"], null))).toEqual([
      "groc",
      "food",
      "trans",
    ]);
  });

  it("skips recent ids that aren't pickable (hidden or deleted)", () => {
    expect(ids(quickCategories(ALL, ["gone", "trans"], null))).toEqual([
      "trans",
      "food",
      "groc",
    ]);
  });

  it("keeps a selected category in the row", () => {
    expect(ids(quickCategories(ALL, ["food", "groc"], "groc"))).toEqual([
      "food",
      "groc",
      "trans",
    ]);
    expect(ids(quickCategories(ALL, ["food", "groc"], "rent"))).toEqual([
      "food",
      "groc",
      "rent",
    ]);
  });

  it("ignores a selected id that isn't pickable", () => {
    expect(ids(quickCategories(ALL, [], "gone"))).toEqual([
      "food",
      "groc",
      "trans",
    ]);
  });

  it("handles fewer categories than slots, and other counts", () => {
    expect(ids(quickCategories([cat("solo")], [], "solo"))).toEqual(["solo"]);
    expect(quickCategories([], ["x"], "x")).toEqual([]);
    expect(ids(quickCategories(ALL, [], null, 2))).toEqual(["food", "groc"]);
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

describe("findCategoryByName with exceptId", () => {
  it("skips the category being renamed", () => {
    const list = [{ id: "a", name: "Food", color: "teal" }];
    expect(findCategoryByName(list, "food", "a")).toBeUndefined();
    expect(findCategoryByName(list, " FOOD ", "b")?.id).toBe("a");
  });
});

describe("nextCategoryIcon", () => {
  const ICONS = ["basket", "cutlery", "car"] as const;

  it("picks the first icon no category uses", () => {
    expect(nextCategoryIcon([{ icon: "basket" }], ICONS)).toBe("cutlery");
  });

  it("picks the least used one when all are taken", () => {
    const used = ["basket", "cutlery", "car", "basket", "car"].map((icon) => ({
      icon,
    }));
    expect(nextCategoryIcon(used, ICONS)).toBe("cutlery");
  });

  it("ignores icons outside the list", () => {
    expect(nextCategoryIcon([{ icon: "tag" }], ICONS)).toBe("basket");
  });
});

describe("moveItem", () => {
  const LIST = ["a", "b", "c", "d"];

  it("moves an item down", () => {
    expect(moveItem(LIST, 0, 2)).toEqual(["b", "c", "a", "d"]);
  });

  it("moves an item up", () => {
    expect(moveItem(LIST, 3, 1)).toEqual(["a", "d", "b", "c"]);
  });

  it("keeps the list when from and to match, without changing the input", () => {
    const result = moveItem(LIST, 2, 2);
    expect(result).toEqual(LIST);
    expect(result).not.toBe(LIST);
  });

  it("clamps indexes out of range", () => {
    expect(moveItem(LIST, 1, 9)).toEqual(["a", "c", "d", "b"]);
    expect(moveItem(LIST, -3, 1)).toEqual(["b", "a", "c", "d"]);
    expect(moveItem([], 0, 1)).toEqual([]);
  });
});
