/*
 * Copy and choices for Settings › Categories (the list and the category sheet), as pure
 * functions so every state is unit-tested.
 */
import { findCategoryByName } from "@/domain/categories";
import { CATEGORY_ICON_KEYS, DEFAULT_CATEGORY_ICON } from "@/domain/entries";
import type { CategoryIcon } from "@/types";

/** The line over the list. The Add expense row leads with the most recently used. */
export const CATEGORY_LIST_HINT =
  "Drag to reorder. The add sheet shows your most recent first.";

/** "food" → "Food": accessibility names for icon and colour swatches. */
export function swatchLabel(key: string): string {
  return key.charAt(0).toUpperCase() + key.slice(1);
}

/** Icons only goals offer (the goal sheet's flag). */
const GOAL_ONLY_ICONS: readonly CategoryIcon[] = ["flag"];

/** The icon grid: every category icon, in rows of seven. */
export function categoryIconChoices(): readonly CategoryIcon[] {
  return CATEGORY_ICON_KEYS.filter((key) => !GOAL_ONLY_ICONS.includes(key));
}

/**
 * The New category row in Add expense: Misc, the icon quick create gives by default, first
 * (picked and in view), then the grid's other icons in the grid's order.
 */
export function quickCategoryIconChoices(): readonly CategoryIcon[] {
  return [
    DEFAULT_CATEGORY_ICON,
    ...categoryIconChoices().filter((key) => key !== DEFAULT_CATEGORY_ICON),
  ];
}

/** Splits `items` into rows of `size` (the icon grid's rows of seven). */
export function chunk<T>(items: readonly T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    rows.push(items.slice(i, i + size));
  }
  return rows;
}

/**
 * Why the name can't be saved, shown under the field: blank, or the name of another live
 * category (any case). Null when it's fine. A blank name gets no message, Save just stays off.
 */
export function categoryNameProblem(
  name: string,
  categories: readonly { id: string; name: string; color: string }[],
  editingId: string | null,
): { message: string | null } | null {
  if (!name.trim()) return { message: null };
  const clash = findCategoryByName(categories, name, editingId ?? undefined);
  return clash ? { message: `You already have ${clash.name}` } : null;
}

/** The list row's caption for a hidden category. */
export function categoryRowCaption(isHidden: boolean): string | undefined {
  return isHidden ? "Hidden from the add sheet" : undefined;
}

/** The snackbar after adding one: "Pets added". */
export function categoryAddedMessage(name: string): string {
  return `${name.trim()} added`;
}

/** The snackbar after deleting one: "Pets deleted". */
export function categoryDeletedMessage(name: string): string {
  return `${name} deleted`;
}

/** The delete confirmation's title: "Delete Pets?". */
export function deleteCategoryTitle(name: string): string {
  return `Delete ${name}?`;
}

/** The delete confirmation's body. Deleting never touches the category's expenses. */
export function deleteCategoryDescription(name: string): string {
  return `Your expenses in ${name} stay as they are. You can move them to another category from the expense.`;
}
