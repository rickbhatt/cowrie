import {
  categoryAddedMessage,
  categoryDeletedMessage,
  categoryIconChoices,
  quickCategoryIconChoices,
  categoryNameProblem,
  categoryRowCaption,
  chunk,
  swatchLabel,
} from "./manage-labels";

describe("swatchLabel", () => {
  it("capitalises a key", () => {
    expect(swatchLabel("teal")).toBe("Teal");
    expect(swatchLabel("")).toBe("");
  });
});

describe("categoryIconChoices", () => {
  it("offers the canvas's 14 icons, without the tag", () => {
    const icons = categoryIconChoices("basket");
    expect(icons).toHaveLength(14);
    expect(icons).not.toContain("tag");
    expect(categoryIconChoices(null)).toEqual(icons);
  });

  it("adds the tag last for a category that has it", () => {
    const icons = categoryIconChoices("tag");
    expect(icons).toHaveLength(15);
    expect(icons.at(-1)).toBe("tag");
  });
});

describe("chunk", () => {
  it("splits into rows, the last one short", () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 7)).toEqual([]);
  });
});

describe("categoryNameProblem", () => {
  const CATEGORIES = [
    { id: "a", name: "Groceries", color: "teal" },
    { id: "b", name: "Rent", color: "violet" },
  ];

  it("blocks a blank name without a message", () => {
    expect(categoryNameProblem("  ", CATEGORIES, null)).toEqual({
      message: null,
    });
  });

  it("blocks another category's name, in any case", () => {
    expect(categoryNameProblem(" rent ", CATEGORIES, "a")).toEqual({
      message: "You already have Rent",
    });
    expect(categoryNameProblem("RENT", CATEGORIES, null)).toEqual({
      message: "You already have Rent",
    });
  });

  it("allows the category's own name and new ones", () => {
    expect(categoryNameProblem("groceries", CATEGORIES, "a")).toBeNull();
    expect(categoryNameProblem("Pets", CATEGORIES, null)).toBeNull();
  });
});

describe("messages", () => {
  it("names the category", () => {
    expect(categoryRowCaption(true)).toBe("Hidden from the add sheet");
    expect(categoryRowCaption(false)).toBeUndefined();
    expect(categoryAddedMessage(" Pets ")).toBe("Pets added");
    expect(categoryDeletedMessage("Pets")).toBe("Pets deleted");
  });
});

describe("quickCategoryIconChoices", () => {
  it("starts with the default tag, then the grid's icons in order", () => {
    const icons = quickCategoryIconChoices();
    expect(icons[0]).toBe("tag");
    expect(icons.slice(1)).toEqual(categoryIconChoices(null));
    expect(new Set(icons).size).toBe(icons.length);
  });
});
