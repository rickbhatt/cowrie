import { newId } from "@/db/id";
import type { Category } from "@/db/models/categories.models";
import * as mutations from "@/db/mutations/categories.mutations";
import * as queries from "@/db/queries/categories.queries";
import { recentCategoryIds } from "@/db/queries/expenses.queries";
import type { Executor } from "@/db/types";
import type { CategoryIcon } from "@/domain/entries";
import { isCategoryColor, type CategoryColor } from "@/theme/categories";
import { isCategoryIcon } from "@/theme/category-icons";

import { getDatabase, write } from "./database";
import { NotFoundError } from "./errors";
import { useLiveQuery } from "./live-query";
import { getSession } from "./session";

export type { Category };
export type CategoryQuery = queries.CategoryQuery;

export type CategoryInput = {
  name: string;
  icon: CategoryIcon;
  color: CategoryColor;
};

export type CategoryChanges = Partial<CategoryInput> & { isHidden?: boolean };

function cleanName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) throw new RangeError("A category needs a name");
  return trimmed;
}

function assertIcon(icon: string): void {
  if (!isCategoryIcon(icon)) {
    throw new RangeError(`Unknown category icon ${icon}`);
  }
}

function assertColor(color: string): void {
  if (!isCategoryColor(color)) {
    throw new RangeError(`Unknown category colour ${color}`);
  }
}

/**
 * A live category of the active ledger, for new or edited expenses. Hidden ones are
 * allowed (an expense may keep a category the user later hid).
 */
export function assertUsableCategory(db: Executor, categoryId: string): void {
  const category = queries.getCategory(db, categoryId);
  if (
    !category ||
    category.deletedAt ||
    category.ledgerId !== getSession(db).ledgerId
  ) {
    throw new NotFoundError("Category", categoryId);
  }
}

export function listCategories(query?: CategoryQuery): Category[] {
  const db = getDatabase();
  return queries.listCategories(db, getSession(db).ledgerId, query);
}

export function getCategory(id: string): Category | undefined {
  return queries.getCategory(getDatabase(), id);
}

/** Adds a category at the end of the list. Returns its id. */
export function addCategory(input: CategoryInput): string {
  const name = cleanName(input.name);
  assertIcon(input.icon);
  assertColor(input.color);
  const id = newId();
  write(["categories"], (tx) => {
    const { ledgerId } = getSession(tx);
    mutations.insertCategory(tx, {
      id,
      ledgerId,
      name,
      icon: input.icon,
      color: input.color,
      sortOrder: queries.nextCategorySortOrder(tx, ledgerId),
    });
  });
  return id;
}

/** Renames, re-icons, recolours, hides or shows a category. */
export function updateCategory(id: string, changes: CategoryChanges): void {
  const values = { ...changes };
  if (values.name !== undefined) values.name = cleanName(values.name);
  if (values.icon !== undefined) assertIcon(values.icon);
  if (values.color !== undefined) assertColor(values.color);
  write(["categories"], (tx) => {
    if (!mutations.updateCategory(tx, id, values)) {
      throw new NotFoundError("Category", id);
    }
  });
}

/**
 * Saves a new order: `ids` from top to bottom. Live categories left out (say, hidden ones
 * the list didn't show) follow in their current order.
 */
export function reorderCategories(ids: readonly string[]): void {
  write(["categories"], (tx) => {
    const current = queries.listCategories(tx, getSession(tx).ledgerId);
    const known = new Set(current.map((category) => category.id));
    for (const id of ids) {
      if (!known.has(id)) throw new NotFoundError("Category", id);
    }
    const listed = new Set(ids);
    const order = [
      ...ids,
      ...current.map((category) => category.id).filter((id) => !listed.has(id)),
    ];
    order.forEach((id, sortOrder) => {
      mutations.updateCategory(tx, id, { sortOrder });
    });
  });
}

/**
 * Soft-deletes a category, in use or not. It leaves every list, but its expenses are kept
 * and still show it (name, icon, colour) until they're moved to another category in Edit
 * expense. `restoreCategory` undoes this.
 */
export function deleteCategory(id: string): void {
  write(["categories"], (tx) => {
    if (!mutations.softDeleteCategory(tx, id)) {
      throw new NotFoundError("Category", id);
    }
  });
}

export function restoreCategory(id: string): void {
  write(["categories"], (tx) => {
    if (!mutations.restoreCategory(tx, id)) {
      throw new NotFoundError("Deleted category", id);
    }
  });
}

/** Live categories in display order; pass `includeHidden: false` for the add sheet. */
export function useCategories({
  includeHidden = true,
  includeDeleted = false,
}: CategoryQuery = {}): Category[] {
  return useLiveQuery(
    ["categories", "settings"],
    (db) =>
      queries.listCategories(db, getSession(db).ledgerId, {
        includeHidden,
        includeDeleted,
      }),
    [includeHidden, includeDeleted],
  );
}

export function useCategory(id: string | undefined): Category | undefined {
  return useLiveQuery(
    ["categories"],
    (db) => (id ? queries.getCategory(db, id) : undefined),
    [id],
  );
}

/** Category ids by when an expense was last added in them, most recent first. */
export function getRecentCategoryIds(limit: number): string[] {
  const db = getDatabase();
  return recentCategoryIds(db, getSession(db).ledgerId, limit);
}

/**
 * Category ids by when an expense was last added in them, most recent first, live (the Add
 * expense sheet's quick row). May name hidden or deleted categories; filter by the list.
 */
export function useRecentCategoryIds(limit: number): string[] {
  return useLiveQuery(
    ["expenses", "settings"],
    (db) => recentCategoryIds(db, getSession(db).ledgerId, limit),
    [limit],
  );
}
