import {
  useCallback,
  useMemo,
  useSyncExternalStore,
  type DependencyList,
} from "react";

import type { Db } from "@/db/types";

import { getVersion, subscribe, type DataTable } from "./changes";
import { getDatabase } from "./database";

/**
 * Reads from the database during render and re-reads whenever one of `tables` changes
 * (or `deps` do). Reads are synchronous: the database is local and small, so screens get
 * data on their first render with no loading state.
 *
 * `deps` must list every value `read` uses from the component, like `useMemo`. They are
 * compared by value (JSON), so keep them to strings, numbers, booleans and undefined.
 */
export function useLiveQuery<T>(
  tables: readonly DataTable[],
  read: (db: Db) => T,
  deps: DependencyList,
): T {
  const key = tables.join(",");
  const subscribeToTables = useCallback(
    (onChange: () => void) =>
      subscribe(key.split(",") as DataTable[], onChange),
    [key],
  );
  const getSnapshot = useCallback(
    () => getVersion(key.split(",") as DataTable[]),
    [key],
  );
  const version = useSyncExternalStore(subscribeToTables, getSnapshot);
  const depsKey = JSON.stringify(deps);

  // `read` is a fresh closure on every render; `deps` (as `depsKey`) stands in for what
  // it captures.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => read(getDatabase()), [version, key, depsKey]);
}
