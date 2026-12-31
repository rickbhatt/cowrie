import { purgeCycles } from "@/db/mutations/cycles.mutations";
import * as mutations from "@/db/mutations/sync.mutations";
import { listPeriods } from "@/db/queries/cycles.queries";
import { getLedger } from "@/db/queries/ledgers.queries";
import * as queries from "@/db/queries/sync.queries";
import { toCalendarDate } from "@/domain/dates";
import { SYNCED_TABLES } from "@/domain/entries";
import { fromWire, parseServerTime, toWire } from "@/db/wire";
import { reportError } from "@/lib/sentry";
import type {
  CycleRow,
  DataTable,
  Executor,
  MemberJoined,
  OutboxItem,
  SyncChange,
  SyncPage,
  SyncPushResult,
  SyncScope,
  SyncServer,
  WireRow,
  WireTable,
} from "@/types";

import { insertMissingCycles } from "./cycles";
import { getDatabase, getSyncServer, write, writeSynced } from "./database";
import { NotFoundError, ServerUnreachableError } from "./errors";
import { getSession } from "./session";
import {
  dropLedgerContents,
  followLedger,
  leaveActiveLedger,
  readRemovedIds,
  readSyncUser,
  saveRemovedIds,
} from "./synced-ledgers";

/*
 * Sync of shared ledgers. SQLite is what the app reads and writes; this keeps it and the server
 * converging, whenever there's a connection. Personal and goals never come near it.
 *
 * - Out: SQLite triggers note every changed row of a shared ledger in `sync_outbox`; a push
 *   sends those rows as they are now. The server refuses what isn't the user's to change and
 *   answers with its own version, which replaces the one here.
 * - In: each ledger is pulled from where the last pull got to. The newer `updated_at` wins, so
 *   seeing a row again (or one's own change coming back) does nothing.
 * - Pull goes first: a phone that was away may have made cycles from dates the owner has since
 *   changed on another one, and they must go before they're pushed.
 *
 * Any step can fail and be tried again from the top. When to sync is in `sync-keeper.ts`.
 */

/** Rows per push (the server takes up to 500). */
const PUSH_SIZE = 200;

/** What screens listen to when a synced table changes. */
const DATA_TABLES: Record<WireTable, DataTable> = {
  users: "ledgers",
  ledgers: "ledgers",
  ledger_members: "ledgers",
  categories: "categories",
  cycles: "cycles",
  incomes: "incomes",
  expenses: "expenses",
};

type Changed = (table: DataTable) => void;

const rowIdOf = (table: WireTable, row: WireRow): string =>
  String(table === "ledger_members" ? row.user_id : row.id);

/** Stores the server's version of a row; it's then nothing to push. */
function store(
  tx: Executor,
  table: WireTable,
  ledgerId: string,
  row: WireRow,
  changed: Changed,
): void {
  mutations.putStoredRow(tx, table, fromWire(table, row));
  if (table !== "users") {
    const rowId = rowIdOf(table, row);
    mutations.deleteOutboxItem(tx, { tableName: table, ledgerId, rowId });
  }
  changed(DATA_TABLES[table]);
}

/** Whether the server's row is newer than the one here, or new. */
function isNews(
  tx: Executor,
  table: WireTable,
  ledgerId: string,
  row: WireRow,
): boolean {
  const mine = queries.getStoredRow(tx, table, ledgerId, rowIdOf(table, row));
  return (
    !mine ||
    parseServerTime(String(row.updated_at)).getTime() > mine.updatedAt.getTime()
  );
}

// ── Pull ───────────────────────────────────────────────────────────────────────────────────

const overlap = (a: CycleRow, b: CycleRow): boolean =>
  (b.endDate === null || a.startDate <= b.endDate) &&
  (a.endDate === null || b.startDate <= a.endDate);

/**
 * Takes in all the cycles the server has for a ledger. Cycles only this phone has are ones it
 * made itself while the server's weren't here yet. They go when they run into the server's (made
 * on another phone of the owner's). In someone else's ledger they only stood in, so any news of
 * its cycles replaces them; in the user's own, the rest are kept to be pushed.
 */
function applyCycles(
  tx: Executor,
  ledgerId: string,
  isOwner: boolean,
  pulled: WireRow[],
  changed: Changed,
): void {
  if (pulled.length === 0) return;
  const local = listPeriods(tx, ledgerId, { includeDeleted: true });
  const news = pulled.filter((row) => isNews(tx, "cycles", ledgerId, row));
  const newsIds = new Set(news.map((row) => row.id));
  const knownIds = new Set(pulled.map((row) => row.id));
  const settled = [
    ...news.map((row) => fromWire("cycles", row) as CycleRow),
    ...local.filter((c) => knownIds.has(c.id) && !newsIds.has(c.id)),
  ].filter((cycle) => !cycle.deletedAt);

  const surplus = local.filter(
    (cycle) =>
      !knownIds.has(cycle.id) &&
      ((!isOwner && news.length > 0) ||
        settled.some((other) => overlap(cycle, other))),
  );
  if (surplus.length > 0) {
    dropCycles(tx, ledgerId, surplus);
    changed("cycles");
  }
  // Deleted ones first: a live one may start on the same day.
  const deletedFirst = [...news].sort(
    (a, b) => Number(!a.deleted_at) - Number(!b.deleted_at),
  );
  for (const row of deletedFirst) store(tx, "cycles", ledgerId, row, changed);
}

function dropCycles(
  tx: Executor,
  ledgerId: string,
  cycles: { id: string }[],
): void {
  purgeCycles(
    tx,
    cycles.map((cycle) => cycle.id),
  );
  for (const { id: rowId } of cycles) {
    mutations.deleteOutboxItem(tx, { tableName: "cycles", ledgerId, rowId });
  }
}

/** Who's new in a ledger of the user's own, by a page not applied yet. */
function whoJoined(
  tx: Executor,
  userId: string,
  ledgerId: string,
  page: SyncPage,
): MemberJoined[] {
  // Not here yet: this phone is catching up, and nobody just joined.
  const ledger = getLedger(tx, ledgerId);
  if (!ledger || ledger.ownerId !== userId || page.ledger?.deleted_at)
    return [];
  return page.members.flatMap((member) => {
    const id = String(member.user_id);
    if (id === userId || member.deleted_at) return [];
    const mine = queries.getStoredRow(tx, "ledger_members", ledgerId, id);
    if (mine && !mine.deletedAt) return [];
    if (!isNews(tx, "ledger_members", ledgerId, member)) return [];
    const name = page.users.find((user) => user.id === id)?.name;
    return name
      ? [{ ledgerId, ledger: ledger.name, person: String(name) }]
      : [];
  });
}

/** Applies one page of a ledger's changes. Returns false if there's nothing more to pull. */
function applyPage(
  tx: Executor,
  userId: string,
  ledgerId: string,
  page: SyncPage,
  cursor: string,
  changed: Changed,
): boolean {
  // Signed out, or stopped syncing it, while the page was on its way.
  if (readSyncUser(tx) !== userId) return false;
  if (!queries.getSyncLedger(tx, ledgerId)) return false;

  const apply = (table: WireTable, rows: WireRow[]) => {
    for (const row of rows) {
      if (isNews(tx, table, ledgerId, row)) {
        store(tx, table, ledgerId, row, changed);
      }
    }
  };
  const removed = page.members.some(
    (m) => m.user_id === userId && m.deleted_at,
  );
  if (removed) {
    // The ledger itself can't be read any more. It isn't here either if it never arrived.
    if (getLedger(tx, ledgerId)) {
      apply(
        "ledger_members",
        page.members.filter((m) => m.user_id === userId),
      );
      saveRemovedIds(tx, [...new Set([...readRemovedIds(tx), ledgerId])]);
    }
    dropLedgerContents(tx, ledgerId);
    for (const table of ["ledgers", "settings", "expenses"] as const) {
      changed(table);
    }
    return false;
  }
  // Not on the server yet: it's in the outbox.
  if (!page.ledger) return false;

  apply("users", page.users);
  apply("ledgers", [page.ledger]);
  apply("ledger_members", page.members);
  if (page.ledger.deleted_at) {
    leaveActiveLedger(tx, ledgerId);
    mutations.deleteSyncLedger(tx, ledgerId);
    changed("ledgers");
    changed("settings");
    return false;
  }
  apply("categories", page.categories);
  applyCycles(
    tx,
    ledgerId,
    page.ledger.owner_id === userId,
    page.cycles,
    changed,
  );
  apply("incomes", page.incomes);
  apply("expenses", page.expenses);
  mutations.setSyncCursor(tx, ledgerId, cursor);

  // The owner's phone may not have made today's cycle yet.
  const ledger = getLedger(tx, ledgerId);
  if (ledger && insertMissingCycles(tx, ledger, toCalendarDate()) > 0) {
    changed("cycles");
  }
  return page.more;
}

const joinListeners = new Set<(event: MemberJoined) => void>();

/** Calls `listener` when someone joins a ledger the user owns. Returns the unsubscribe. */
export function onMemberJoined(
  listener: (event: MemberJoined) => void,
): () => void {
  joinListeners.add(listener);
  return () => {
    joinListeners.delete(listener);
  };
}

const earlier = (a: string, b: string): string =>
  parseServerTime(a) <= parseServerTime(b) ? a : b;

async function pullLedger(
  server: SyncServer,
  userId: string,
  ledgerId: string,
): Promise<void> {
  let since = queries.getSyncLedger(getDatabase(), ledgerId)?.cursor ?? null;
  let checkpoint: string | null = null;
  let more = true;
  while (more) {
    const page = await server.pull(ledgerId, since);
    since = page.cursor;
    // The first page's: changes since then may have missed the pages already read.
    checkpoint ??= page.checkpoint;
    const cursor =
      page.more && page.cursor ? earlier(page.cursor, checkpoint) : checkpoint;
    let joined: MemberJoined[] = [];
    writeSynced((tx, changed) => {
      joined = whoJoined(tx, userId, ledgerId, page);
      more = applyPage(tx, userId, ledgerId, page, cursor, changed);
    });
    for (const event of joined) {
      for (const listener of [...joinListeners]) listener(event);
    }
  }
}

/** Starts syncing ledgers the user joined, or shared from another phone. */
async function followNewLedgers(
  server: SyncServer,
  userId: string,
): Promise<void> {
  const memberships = await server.listMemberships();
  writeSynced((tx, changed) => {
    if (readSyncUser(tx) !== userId) return;
    for (const { ledgerId, isOpen } of memberships) {
      if (!isOpen || queries.getSyncLedger(tx, ledgerId)) continue;
      followLedger(tx, ledgerId, { includeDeleted: true });
      changed("ledgers");
    }
  });
}

// ── Push ───────────────────────────────────────────────────────────────────────────────────

/**
 * The outbox in the order the server needs: parents first, and deleted cycles before live ones,
 * as one may take the other's start date.
 */
function readOutbox(db: Executor): OutboxItem[] {
  const rank = ({ tableName, ledgerId, rowId }: OutboxItem): number => {
    const deletedCycle =
      tableName === "cycles" &&
      queries.getStoredRow(db, tableName, ledgerId, rowId)?.deletedAt;
    return SYNCED_TABLES.indexOf(tableName) * 2 + (deletedCycle ? 0 : 1);
  };
  return queries
    .listOutbox(db)
    .map((item) => ({ item, rank: rank(item) }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ item }) => item);
}

/** Takes in what the server did with one pushed row. */
function applyResult(
  tx: Executor,
  item: OutboxItem,
  result: SyncPushResult,
  changed: Changed,
): void {
  const { tableName, ledgerId, rowId } = item;
  switch (result.status) {
    case "ok":
      mutations.deleteOutboxItem(tx, item);
      return;
    case "refused":
      // Changed again meanwhile: the next push asks again.
      if (!mutations.deleteOutboxItem(tx, item)) return;
      if (result.row) store(tx, tableName, ledgerId, result.row, changed);
      return;
    case "replaced":
      if (!queries.getSyncLedger(tx, ledgerId)) return;
      dropCycles(tx, ledgerId, [{ id: rowId }]);
      if (isNews(tx, tableName, ledgerId, result.row)) {
        store(tx, tableName, ledgerId, result.row, changed);
      }
      changed("cycles");
      return;
    case "locked":
    case "invalid":
    // Both stay in the outbox.
  }
}

async function pushOutbox(server: SyncServer, userId: string): Promise<void> {
  const db = getDatabase();
  const outbox = readOutbox(db);
  for (let i = 0; i < outbox.length; i += PUSH_SIZE) {
    const items: OutboxItem[] = [];
    const changes: SyncChange[] = [];
    const gone: OutboxItem[] = [];
    for (const item of outbox.slice(i, i + PUSH_SIZE)) {
      const { tableName, ledgerId, rowId } = item;
      const row = queries.getStoredRow(db, tableName, ledgerId, rowId);
      if (!row) {
        gone.push(item);
        continue;
      }
      // As it is now: it may have changed since the outbox was read.
      items.push({ ...item, changedAt: row.updatedAt });
      changes.push({ table: tableName, row: toWire(tableName, row) });
    }
    if (readSyncUser(db) !== userId) return;
    const results = changes.length > 0 ? await server.push(changes) : [];
    writeSynced((tx, changed) => {
      for (const { tableName, ledgerId, rowId } of gone) {
        mutations.deleteOutboxItem(tx, { tableName, ledgerId, rowId });
      }
      results.forEach((result, n) =>
        applyResult(tx, items[n], result, changed),
      );
    });
    results.forEach((result, n) => {
      if (result.status !== "invalid") return;
      reportError(
        "The server can't take a row",
        new Error(`${changes[n].table}: ${result.message}`),
        "warning",
      );
    });
  }
}

// ── Running ────────────────────────────────────────────────────────────────────────────────

type Wanted = { everything: boolean; ledgerIds: Set<string> };

let wanted: Wanted | null = null;
let running: Promise<boolean> | null = null;
let pauses = 0;

/** Adds to what the next sync does. */
function want(scope: SyncScope): void {
  wanted ??= { everything: false, ledgerIds: new Set() };
  if (scope === "all") wanted.everything = true;
  else if (scope !== "outbox") wanted.ledgerIds.add(scope.ledgerId);
}

async function syncOnce({ everything, ledgerIds }: Wanted): Promise<void> {
  const server = getSyncServer();
  const db = getDatabase();
  const userId = readSyncUser(db);
  if (!server || !userId) return;
  // Signed out on the server, or not signed in as this user: nothing to do until they are.
  if ((await server.getUserId()) !== userId) return;

  if (everything) await followNewLedgers(server, userId);
  for (const { ledgerId } of queries.listSyncLedgers(getDatabase())) {
    if (everything || ledgerIds.has(ledgerId)) {
      await pullLedger(server, userId, ledgerId);
    }
  }
  await pushOutbox(server, userId);
}

async function run(): Promise<boolean> {
  try {
    // Lets calls made together become one sync.
    await Promise.resolve();
    while (wanted && pauses === 0) {
      const now: Wanted = wanted;
      wanted = null;
      await syncOnce(now);
    }
    return true;
  } catch (error) {
    wanted = null;
    if (error instanceof ServerUnreachableError) {
      console.warn("Sync paused:", error.message);
    } else {
      reportError("Sync failed", error, "warning");
    }
    return false;
  } finally {
    running = null;
  }
}

/**
 * Syncs shared ledgers: one sync at a time, and a call during one adds to it. Does nothing
 * while signed out. Never throws; false if it failed and should be tried again, with "all".
 */
export function syncNow(scope: SyncScope = "all"): Promise<boolean> {
  want(scope);
  running ??= run();
  return running;
}

/** Runs `work` with no sync going on, after the current one ends. */
export async function withSyncPaused<T>(work: () => Promise<T>): Promise<T> {
  pauses++;
  try {
    await running;
    return await work();
  } finally {
    pauses--;
  }
}

/**
 * Makes one of the user's ledgers a shared one: from now on it syncs, with everything in it.
 * They must be signed in, and it can't be Personal. Inviting people comes after it's synced.
 */
export function shareLedger(ledgerId: string): void {
  write(["ledgers"], (tx) => {
    const ledger = getLedger(tx, ledgerId);
    if (!ledger || ledger.deletedAt)
      throw new NotFoundError("Ledger", ledgerId);
    if (ledger.isPersonal) {
      throw new Error("The Personal ledger can't be shared");
    }
    if (ledger.ownerId !== getSession(tx).userId) {
      throw new Error("Only a ledger's owner can share it");
    }
    if (!readSyncUser(tx)) throw new Error("Sign in to share a ledger");
    if (queries.getSyncLedger(tx, ledgerId)) return;
    followLedger(tx, ledgerId, { includeDeleted: false });
  });
}
