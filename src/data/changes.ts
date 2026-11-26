import type { DataTable } from "@/types";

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
