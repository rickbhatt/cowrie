import type { Db } from "@/db/types";

import { notifyChanged, type DataTable } from "./changes";

/*
 * The data layer doesn't open the database itself: DatabaseGate hands it the app's client
 * once migrations and the seed have run, and tests hand it an in-memory one. That keeps
 * expo-sqlite out of this module, so the repositories and hooks run under Jest.
 */

let current: Db | null = null;

export function setDatabase(db: Db | null): void {
  current = db;
}

export function getDatabase(): Db {
  if (!current) throw new Error("The database isn't open yet");
  return current;
}

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/**
 * Runs `work` in one transaction, then tells live hooks reading `tables` to refresh.
 * Listeners hear about the change only after it's committed, and not at all if it fails.
 * Don't nest: helpers called from inside take the transaction instead.
 */
export function write<T>(tables: readonly DataTable[], work: (tx: Tx) => T): T {
  const result = getDatabase().transaction((tx) => work(tx));
  notifyChanged(tables);
  return result;
}
