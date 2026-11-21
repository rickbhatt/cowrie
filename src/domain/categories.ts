/*
 * Category picking for the Add / Edit expense sheet (which categories the quick row shows,
 * the colour a quick-created category gets) and Manage categories (a new category's icon,
 * reordering). Pure functions, no React or DB.
 */

/** The fields these helpers need from a category row. */
export type PickableCategory = { id: string; name: string; color: string };

/**
 * How many categories the Add expense row shows before "More": the canvas row's recent group.
 * The row scrolls sideways, so names show in full.
 */
export const QUICK_CATEGORY_COUNT = 3;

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
 * The value in `palette` the fewest `used` values match: the first unused one, or, when every
 * one is taken, the least used (earliest in the palette on a tie).
 */
function leastUsed<V extends string>(
  used: readonly string[],
  palette: readonly V[],
): V {
  if (palette.length === 0) throw new RangeError("The palette is empty");
  const uses = new Map<string, number>();
  for (const value of used) uses.set(value, (uses.get(value) ?? 0) + 1);
  let best = palette[0];
  for (const value of palette) {
    if ((uses.get(value) ?? 0) < (uses.get(best) ?? 0)) best = value;
  }
  return best;
}

/**
 * The colour for a new category: the first hue in `palette` no category uses yet, or, when
 * every hue is taken, the least used one (earliest in the palette on a tie).
 */
export function nextCategoryColor<C extends string>(
  categories: readonly { color: string }[],
  palette: readonly C[],
): C {
  return leastUsed(
    categories.map((category) => category.color),
    palette,
  );
}

/** The icon for a new category (Manage categories → +), picked like its colour. */
export function nextCategoryIcon<I extends string>(
  categories: readonly { icon: string }[],
  icons: readonly I[],
): I {
  return leastUsed(
    categories.map((category) => category.icon),
    icons,
  );
}

/**
 * A live category whose name matches `name` (trimmed, any case), so quick create picks it
 * instead of adding a duplicate.
 */
export function findCategoryByName<T extends PickableCategory>(
  categories: readonly T[],
  name: string,
  /** Skip this category (the one being renamed). */
  exceptId?: string,
): T | undefined {
  const wanted = name.trim().toLocaleLowerCase();
  if (!wanted) return undefined;
  return categories.find(
    (category) =>
      category.id !== exceptId &&
      category.name.trim().toLocaleLowerCase() === wanted,
  );
}

/**
 * `list` with the item at `from` moved to `to` (drag to reorder). Indexes out of range are
 * clamped; the input is never changed.
 */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list];
  if (next.length === 0) return next;
  const last = next.length - 1;
  const source = Math.min(Math.max(from, 0), last);
  const target = Math.min(Math.max(to, 0), last);
  const [item] = next.splice(source, 1);
  next.splice(target, 0, item);
  return next;
}
