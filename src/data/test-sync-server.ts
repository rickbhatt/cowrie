/*
 * Test-only: shared ledgers on a server in memory, with the rules of `push_changes`,
 * `pull_ledger` and the policies in supabase/migrations (checked there by `bun run test:rls`).
 */
import type {
  InviteRefusal,
  SyncChange,
  SyncedTable,
  SyncPage,
  SyncPushResult,
  SyncServer,
  WireRow,
} from "@/types";

import { ServerUnreachableError } from "./errors";

type Stored = WireRow & { synced_at: string };

const OWNERS_ONLY: readonly SyncedTable[] = [
  "ledgers",
  "ledger_members",
  "cycles",
];

export function createTestSyncServer({ pageSize = 500 } = {}) {
  const tables: Record<SyncedTable | "users", Map<string, Stored>> = {
    users: new Map(),
    ledgers: new Map(),
    ledger_members: new Map(),
    categories: new Map(),
    cycles: new Map(),
    incomes: new Map(),
    expenses: new Map(),
  };
  const flags = { online: true, plus: true };
  const listeners = new Set<{ ledgerId: string; onChange: () => void }>();
  const calls = { pull: 0, push: 0 };
  let clock = Date.parse("2030-01-01T00:00:00Z");
  /** Like Postgres: microseconds, and never the same twice. */
  const stamp = () => new Date(++clock).toISOString().replace("Z", "123+00:00");

  const keyOf = (table: SyncedTable | "users", row: WireRow) =>
    table === "ledger_members"
      ? `${row.ledger_id}:${row.user_id}`
      : String(row.id);
  const put = (table: SyncedTable | "users", row: WireRow) =>
    tables[table].set(keyOf(table, row), { ...row, synced_at: stamp() });
  const rowsOf = (table: SyncedTable, ledgerId: string) =>
    [...tables[table].values()].filter((row) => row.ledger_id === ledgerId);
  const time = (value: unknown) => Date.parse(String(value));
  const isMember = (ledgerId: string, userId: string) => {
    const member = tables.ledger_members.get(`${ledgerId}:${userId}`);
    return member !== undefined && !member.deleted_at;
  };
  const tell = (ledgerId: string) => {
    for (const listener of [...listeners]) {
      if (listener.ledgerId === ledgerId) listener.onChange();
    }
  };

  function pushOne(userId: string, { table, row }: SyncChange): SyncPushResult {
    const ledgerId = String(table === "ledgers" ? row.id : row.ledger_id);
    const existing = tables[table].get(keyOf(table, row));
    const ledger = tables.ledgers.get(ledgerId);
    const newer = !existing || time(row.updated_at) > time(existing.updated_at);
    const ownerId = table === "ledgers" ? row.owner_id : ledger?.owner_id;
    const mayRead = isMember(ledgerId, userId) || ownerId === userId;
    const mayWrite =
      mayRead &&
      (OWNERS_ONLY.includes(table) || (table === "categories" && existing)
        ? ownerId === userId || (table === "categories" && !newer)
        : table === "categories" || row.created_by === userId) &&
      (!existing || existing.created_by === row.created_by) &&
      (table === "ledgers" || (ledger !== undefined && !ledger.deleted_at)) &&
      (table !== "ledger_members" || existing !== undefined);
    if (ledger && !ledger.deleted_at && !flags.plus)
      return { status: "locked" };
    if (!mayWrite) {
      return {
        status: "refused",
        row: existing && mayRead ? existing : null,
      };
    }
    if (table === "expenses" && !tables.categories.has(String(row.category_id)))
      return { status: "invalid", message: "no such category" };
    if (table === "cycles" && !existing && !row.deleted_at) {
      const same = rowsOf("cycles", ledgerId).find(
        (cycle) => !cycle.deleted_at && cycle.start_date === row.start_date,
      );
      if (same) return { status: "replaced", row: same };
    }
    if (newer) {
      put(table, row);
      if (table === "ledgers" && !existing) addMember(ledgerId, userId, true);
      tell(ledgerId);
    }
    return { status: "ok" };
  }

  function pull(userId: string, ledgerId: string, since: string | null) {
    const after = since === null ? -Infinity : time(since);
    const isNew = (row: Stored) => time(row.synced_at) > after;
    const member = isMember(ledgerId, userId);
    const ledger = member ? (tables.ledgers.get(ledgerId) ?? null) : null;
    const read = (table: SyncedTable) =>
      member ? rowsOf(table, ledgerId) : [];
    const members = rowsOf("ledger_members", ledgerId).filter(
      (row) => member || row.user_id === userId,
    );
    const entries = (["incomes", "expenses"] as const)
      .flatMap((table) => read(table).map((row) => ({ table, row })))
      .filter(({ row }) => isNew(row))
      .sort((a, b) => time(a.row.synced_at) - time(b.row.synced_at))
      .slice(0, pageSize);
    const page: SyncPage = {
      ledger,
      members,
      users: members.flatMap(
        (row) => tables.users.get(String(row.user_id)) ?? [],
      ),
      cycles: read("cycles").some(isNew) ? read("cycles") : [],
      categories: read("categories").filter(isNew),
      incomes: entries.filter((e) => e.table === "incomes").map((e) => e.row),
      expenses: entries.filter((e) => e.table === "expenses").map((e) => e.row),
      cursor: entries.at(-1)?.row.synced_at ?? null,
      more: entries.length >= pageSize,
      // Some way back, so the latest changes come again next time.
      checkpoint: new Date(clock - 10).toISOString(),
    };
    return page;
  }

  function addMember(ledgerId: string, userId: string, isOwner = false) {
    const now = new Date(++clock).toISOString();
    put("ledger_members", {
      ledger_id: ledgerId,
      user_id: userId,
      role: isOwner ? "owner" : "member",
      joined_at: now,
      created_at: now,
      updated_at: now,
      deleted_at: null,
    });
    tell(ledgerId);
  }

  const membersOf = (ledgerId: string) =>
    rowsOf("ledger_members", ledgerId).filter((row) => !row.deleted_at);
  const takeOut = (ledgerId: string, userId: string) => {
    const now = new Date(++clock).toISOString();
    const member = tables.ledger_members.get(`${ledgerId}:${userId}`)!;
    put("ledger_members", { ...member, deleted_at: now, updated_at: now });
    tell(ledgerId);
  };

  /** Codes are "CODE" and the ledger's place among them. */
  const invites: string[] = [];
  /** The ledger a code is for, or why it can't be joined. */
  const findInvite = (
    userId: string,
    code: string,
  ): { ledgerId: string } | { status: InviteRefusal } => {
    const ledgerId = invites[Number(code.replace("CODE", ""))];
    const ledger = tables.ledgers.get(ledgerId);
    if (!ledger || ledger.deleted_at) return { status: "invalid" };
    if (isMember(ledgerId, userId)) return { ledgerId };
    if (!flags.plus) return { status: "locked" };
    if (membersOf(ledgerId).length >= 6) return { status: "full" };
    return { ledgerId };
  };

  const reach = () => {
    if (!flags.online) throw new ServerUnreachableError("Offline");
  };

  return {
    flags,
    calls,
    listeners,
    row: (table: SyncedTable, key: string) => tables[table].get(key),
    rows: (table: SyncedTable) => [...tables[table].values()],
    put,
    addMember,
    removeMember: takeOut,
    /** The server as one signed-in user sees it, creating them on first use. */
    as: (userId: string): SyncServer => {
      const now = "2026-01-01T00:00:00.000Z";
      if (!tables.users.has(userId)) {
        put("users", {
          id: userId,
          name: userId,
          created_at: now,
          updated_at: now,
          deleted_at: null,
        });
      }
      return {
        getUserId: async () => userId,
        listMemberships: async () => {
          reach();
          return [...tables.ledger_members.values()]
            .filter((row) => row.user_id === userId)
            .map((row) => ({
              ledgerId: String(row.ledger_id),
              isOpen:
                !row.deleted_at &&
                !tables.ledgers.get(String(row.ledger_id))?.deleted_at,
            }));
        },
        pull: async (ledgerId, since) => {
          reach();
          calls.pull++;
          return pull(userId, ledgerId, since);
        },
        push: async (changes) => {
          reach();
          calls.push++;
          return changes.map((change) => pushOne(userId, change));
        },
        subscribe: (ledgerId, onChange) => {
          const listener = { ledgerId, onChange };
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
        createInvite: async (ledgerId) => {
          reach();
          if (tables.ledgers.get(ledgerId)?.owner_id !== userId) {
            throw new Error("42501: Not your ledger");
          }
          if (!flags.plus) return { status: "locked" };
          const spotsLeft = 6 - membersOf(ledgerId).length;
          if (spotsLeft <= 0) return { status: "full" };
          if (!invites.includes(ledgerId)) invites.push(ledgerId);
          return {
            status: "ok",
            value: {
              code: `CODE${invites.indexOf(ledgerId)}`,
              expiresAt: new Date(Date.now() + 7 * 86_400_000),
              spotsLeft,
            },
          };
        },
        previewInvite: async (code) => {
          reach();
          const found = findInvite(userId, code);
          if ("status" in found) return found;
          const ledger = tables.ledgers.get(found.ledgerId)!;
          return {
            status: "ok",
            value: {
              ledgerId: found.ledgerId,
              name: String(ledger.name),
              icon: String(ledger.icon),
              color: String(ledger.color),
              ownerName: String(
                tables.users.get(String(ledger.owner_id))?.name,
              ),
              initials: membersOf(found.ledgerId).map((row) =>
                String(row.user_id)[0].toUpperCase(),
              ),
              period: null,
              joined: isMember(found.ledgerId, userId),
            },
          };
        },
        acceptInvite: async (code) => {
          reach();
          const found = findInvite(userId, code);
          if ("status" in found) return found;
          if (!isMember(found.ledgerId, userId)) {
            addMember(found.ledgerId, userId);
          }
          return { status: "ok", value: found };
        },
        leaveLedger: async (ledgerId) => {
          reach();
          takeOut(ledgerId, userId);
        },
      };
    },
  };
}
