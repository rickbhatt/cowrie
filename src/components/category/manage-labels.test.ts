import {
  categoryAddedMessage,
  categoryDeletedMessage,
  deleteCategoryDescription,
  deleteCategoryTitle,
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
  it("offers every category icon, Misc included", () => {
    const icons = categoryIconChoices();
    expect(icons).toHaveLength(36);
    expect(icons).toContain("misc");
    expect(icons).toContain("smoking");
    expect(icons).toContain("bank");
    expect(icons).toContain("sack");
    expect(icons).toContain("emi");
    expect(icons).not.toContain("flag");
    expect(new Set(icons).size).toBe(icons.length);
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
    expect(deleteCategoryTitle("Pets")).toBe("Delete Pets?");
    expect(deleteCategoryDescription("Pets")).toBe(
      "Your expenses in Pets stay as they are. You can move them to another category from the expense.",
    );
  });
});

describe("quickCategoryIconChoices", () => {
  it("starts with Misc, then the grid's other icons in order", () => {
    const icons = quickCategoryIconChoices();
    expect(icons[0]).toBe("misc");
    expect(icons.slice(1)).toEqual(
      categoryIconChoices().filter((icon) => icon !== "misc"),
    );
    expect(new Set(icons).size).toBe(icons.length);
  });
});
