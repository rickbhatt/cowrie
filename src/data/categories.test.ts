import { DEFAULT_CATEGORIES } from "@/db/seed";

import {
  addCategory,
  deleteCategory,
  getCategory,
  getRecentCategoryIds,
  listCategories,
  reorderCategories,
  restoreCategory,
  updateCategory,
} from "./categories";
import { NotFoundError } from "./errors";
import {
  addExpense,
  deleteExpense,
  getExpense,
  updateExpense,
} from "./expenses";
import { countRows, setupData } from "./test-utils";

const names = (query?: Parameters<typeof listCategories>[0]) =>
  listCategories(query).map((c) => c.name);

describe("categories repository", () => {
  it("lists the seeded categories in order", async () => {
    await setupData();
    expect(names()).toEqual(DEFAULT_CATEGORIES.map((c) => c.name));
  });

  it("adds a category at the end, with a trimmed name", async () => {
    const { ledgerId } = await setupData();
    const id = addCategory({ name: "  Pets ", icon: "paw", color: "teal" });
    expect(getCategory(id)).toMatchObject({
      ledgerId,
      name: "Pets",
      icon: "paw",
      color: "teal",
      isHidden: false,
      sortOrder: DEFAULT_CATEGORIES.length,
    });
    expect(names().at(-1)).toBe("Pets");
  });

  it("rejects a blank name, unknown icon or colour", async () => {
    const { raw } = await setupData();
    const valid = { name: "Pets", icon: "paw", color: "teal" } as const;
    expect(() => addCategory({ ...valid, name: "  " })).toThrow(RangeError);
    expect(() => addCategory({ ...valid, icon: "rocket" as never })).toThrow(
      RangeError,
    );
    expect(() => addCategory({ ...valid, color: "beige" as never })).toThrow(
      RangeError,
    );
    expect(countRows(raw, "categories")).toBe(DEFAULT_CATEGORIES.length);
  });

  it("renames, re-icons and recolours", async () => {
    await setupData();
    const [first] = listCategories();
    updateCategory(first.id, {
      name: "Eating out",
      icon: "gift",
      color: "blue",
    });
    expect(getCategory(first.id)).toMatchObject({
      name: "Eating out",
      icon: "gift",
      color: "blue",
    });
    expect(() => updateCategory("nope", { name: "X" })).toThrow(NotFoundError);
    expect(() => updateCategory(first.id, { name: "" })).toThrow(RangeError);
  });

  it("hides a category from the add sheet but keeps it in the full list", async () => {
    await setupData();
    const [first] = listCategories();
    updateCategory(first.id, { isHidden: true });
    expect(names({ includeHidden: false })).not.toContain(first.name);
    expect(names()).toContain(first.name);

    updateCategory(first.id, { isHidden: false });
    expect(names({ includeHidden: false })).toContain(first.name);
  });

  it("reorders; categories left out follow in their current order", async () => {
    await setupData();
    const all = listCategories();
    const [a, b, c] = all;
    reorderCategories([c.id, a.id]);
    expect(names()).toEqual([
      c.name,
      a.name,
      b.name,
      ...all.slice(3).map((x) => x.name),
    ]);
    expect(listCategories().map((x) => x.sortOrder)).toEqual(
      all.map((_, i) => i),
    );
    expect(() => reorderCategories(["nope"])).toThrow(NotFoundError);
  });

  it("soft-deletes and restores", async () => {
    const { raw } = await setupData();
    const [first] = listCategories();
    deleteCategory(first.id);
    expect(names()).not.toContain(first.name);
    expect(names({ includeDeleted: true })).toContain(first.name);
    expect(countRows(raw, "categories")).toBe(DEFAULT_CATEGORIES.length);
    expect(() => deleteCategory(first.id)).toThrow(NotFoundError);

    restoreCategory(first.id);
    expect(names()[0]).toBe(first.name);
    expect(() => restoreCategory(first.id)).toThrow(NotFoundError);
  });

  it("deletes a category in use, keeping its expenses until they're moved", async () => {
    await setupData();
    const [food, groceries] = listCategories();
    const id = addExpense({
      amountPaise: 10_000,
      date: "2026-11-02",
      categoryId: food.id,
      paymentMethod: "upi",
    });
    deleteCategory(food.id);
    expect(names()).not.toContain(food.name);
    expect(getExpense(id)).toMatchObject({
      deletedAt: null,
      category: { name: food.name },
    });

    // Moved to another category later, from Edit expense.
    updateExpense(id, { categoryId: groceries.id });
    expect(getExpense(id)?.category.name).toBe(groceries.name);
  });

  it("puts a new category after the live ones, ignoring deleted ones", async () => {
    await setupData();
    const all = listCategories();
    deleteCategory(all.at(-1)!.id);
    const id = addCategory({ name: "Pets", icon: "paw", color: "teal" });
    expect(getCategory(id)?.sortOrder).toBe(all.length - 1);
  });
});

describe("getRecentCategoryIds", () => {
  it("orders categories by their latest expense, ignoring deleted ones", async () => {
    const { raw } = await setupData();
    const [food, groc, trans] = listCategories().map((c) => c.id);
    expect(getRecentCategoryIds(5)).toEqual([]);

    const add = (categoryId: string, createdAt: number) => {
      const id = addExpense({
        amountPaise: 10_000,
        date: "2026-11-02",
        categoryId,
        paymentMethod: "upi",
      });
      raw.exec(
        `UPDATE expenses SET created_at = ${createdAt} WHERE id = '${id}'`,
      );
      return id;
    };
    add(food, 1_000);
    add(groc, 2_000);
    add(food, 3_000);
    const latest = add(trans, 4_000);

    expect(getRecentCategoryIds(5)).toEqual([trans, food, groc]);
    expect(getRecentCategoryIds(2)).toEqual([trans, food]);

    deleteExpense(latest);
    expect(getRecentCategoryIds(5)).toEqual([food, groc]);
  });
});
