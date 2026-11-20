/*
 * Category picking for the Add / Edit expense sheet: which categories the quick row shows,
 * and the colour a quick-created category gets. Pure functions, no React or DB.
 */

/** The fields these helpers need from a category row. */
export type PickableCategory = { id: string; name: string; color: string };

/** How many categories the Add expense row shows before "More". */
export const QUICK_CATEGORY_COUNT = 2;

/**
 * The categories in the sheet's quick row: the most recently used first, topped up from the
 * display order (so a new ledger with no expenses shows its first ones). A selected category
 * that isn't among them (picked from "More", or an edited expense's) takes the last slot, so
 * the choice is always visible.
 *
 * `categories` are the pickable ones in display order; `recentIds` are category ids, most
 * recently used first (ids not in `categories`, such as hidden ones, are skipped).
 */
export function quickCategories<T extends PickableCategory>(
  categories: readonly T[],
  recentIds: readonly string[],
  selectedId: string | null,
  count: number = QUICK_CATEGORY_COUNT,
): T[] {
  if (count <= 0) return [];
  const byId = new Map(categories.map((category) => [category.id, category]));
  const picked: T[] = [];
  const add = (category: T | undefined) => {
    if (category && !picked.includes(category)) picked.push(category);
  };
  for (const id of recentIds) add(byId.get(id));
  for (const category of categories) add(category);

  const quick = picked.slice(0, count);
  const selected = selectedId ? byId.get(selectedId) : undefined;
  if (selected && !quick.includes(selected)) quick[quick.length - 1] = selected;
  return quick;
}

/**
 * The colour for a new category: the first hue in `palette` no category uses yet, or, when
 * every hue is taken, the least used one (earliest in the palette on a tie).
 */
export function nextCategoryColor<C extends string>(
  categories: readonly { color: string }[],
  palette: readonly C[],
): C {
  if (palette.length === 0) throw new RangeError("The palette is empty");
  const uses = new Map<string, number>();
  for (const { color } of categories) {
    uses.set(color, (uses.get(color) ?? 0) + 1);
  }
  let best = palette[0];
  for (const color of palette) {
    if ((uses.get(color) ?? 0) < (uses.get(best) ?? 0)) best = color;
  }
  return best;
}

/**
 * A live category whose name matches `name` (trimmed, any case), so quick create picks it
 * instead of adding a duplicate.
 */
export function findCategoryByName<T extends PickableCategory>(
  categories: readonly T[],
  name: string,
): T | undefined {
  const wanted = name.trim().toLocaleLowerCase();
  if (!wanted) return undefined;
  return categories.find(
    (category) => category.name.trim().toLocaleLowerCase() === wanted,
  );
}
