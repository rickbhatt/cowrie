import { useEffect, useState } from "react";
import { AppState } from "react-native";

import { hasOutbox, listSyncLedgers } from "@/db/queries/sync.queries";
import type { Executor, SyncScope } from "@/types";

import { subscribe } from "./changes";
import { getDatabase, getSyncServer } from "./database";
import { useLiveQuery } from "./live-query";
import { syncNow } from "./sync";
import { readSyncUser } from "./synced-ledgers";

/** Changes made together (or several Realtime events) become one sync. */
const SYNC_DELAY_MS = 300;

/** Waits after a failed sync, in turn; the last one repeats. */
const RETRY_DELAYS_MS = [5_000, 15_000, 60_000, 300_000];

/** Syncs soon after being asked, and keeps trying after a failure until stopped. */
export function createSyncRunner() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let failures = 0;
  let stopped = false;
  let scopes: SyncScope[] = [];

  const run = async () => {
    const asked = scopes;
    scopes = [];
    const results = await Promise.all(asked.map((scope) => syncNow(scope)));
    if (stopped) return;
    if (results.every(Boolean)) {
      failures = 0;
      return;
    }
    const delay =
      RETRY_DELAYS_MS[Math.min(failures, RETRY_DELAYS_MS.length - 1)];
    failures++;
    request("all", delay);
  };

  const request = (scope: SyncScope, delay = SYNC_DELAY_MS) => {
    if (stopped) return;
    scopes.push(scope);
    clearTimeout(timer);
    timer = setTimeout(() => void run(), delay);
  };

  return {
    request: (scope: SyncScope) => request(scope),
    stop: () => {
      stopped = true;
      clearTimeout(timer);
    },
  };
}

function useForeground(): boolean {
  const [foreground, setForeground] = useState(
    () => AppState.currentState !== "background",
  );
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) =>
      setForeground(state !== "background"),
    );
    return () => subscription.remove();
  }, []);
  return foreground;
}

const readSyncTargets = (db: Executor) => ({
  userId: readSyncUser(db),
  ledgerIds: listSyncLedgers(db)
    .map((ledger) => ledger.ledgerId)
    .sort()
    .join(","),
});

/**
 * Keeps shared ledgers in sync while the app is open and the user is signed in: when it opens
 * or comes back, after each change here, and when the server says something changed. In the
 * background it lets go of the connection. Mounted once, by DatabaseGate.
 */
export function useSync(): void {
  const { userId, ledgerIds } = useLiveQuery(
    ["settings", "ledgers"],
    readSyncTargets,
    [],
  );
  const foreground = useForeground();
  const activeUser = foreground ? userId : null;

  useEffect(() => {
    const server = getSyncServer();
    if (!activeUser || !server) return;
    const runner = createSyncRunner();
    runner.request("all");
    const stopWatching = subscribe(
      ["ledgers", "categories", "cycles", "incomes", "expenses"],
      () => {
        if (hasOutbox(getDatabase())) runner.request("outbox");
      },
    );
    // Only with a shared ledger: open connections are limited, and most users have none.
    const connections = (ledgerIds ? ledgerIds.split(",") : []).map(
      (ledgerId) =>
        server.subscribe(ledgerId, () => runner.request({ ledgerId })),
    );
    return () => {
      runner.stop();
      stopWatching();
      for (const disconnect of connections) disconnect();
    };
  }, [activeUser, ledgerIds]);
}
