/*
 * Change notifications for live hooks. Every write in the data layer reports the tables it
 * touched; hooks subscribe to the tables they read and re-run when one changes. This
 * replaces drizzle's `useLiveQuery`, which watches a single table (so it misses joins and
 * totals) and relies on expo-sqlite's native listener (absent under Jest). Sync (Phase 2)
 * will report the tables it writes the same way.
 */

export type DataTable =
  "expenses" | "incomes" | "categories" | "cycles" | "ledgers" | "settings";

type Listener = { tables: ReadonlySet<DataTable>; onChange: () => void };

const versions = new Map<DataTable, number>();
const listeners = new Set<Listener>();

/** Tells subscribers of any of `tables` that their data changed. */
export function notifyChanged(tables: readonly DataTable[]): void {
  if (tables.length === 0) return;
  for (const table of tables)
    versions.set(table, (versions.get(table) ?? 0) + 1);
  for (const listener of [...listeners]) {
    if (tables.some((table) => listener.tables.has(table))) listener.onChange();
  }
}

/** Calls `onChange` after each change to any of `tables`. Returns the unsubscribe. */
export function subscribe(
  tables: readonly DataTable[],
  onChange: () => void,
): () => void {
  const listener: Listener = { tables: new Set(tables), onChange };
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** A number that changes whenever any of `tables` changes (a snapshot for hooks). */
export function getVersion(tables: readonly DataTable[]): number {
  let version = 0;
  for (const table of tables) version += versions.get(table) ?? 0;
  return version;
}
