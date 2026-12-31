import { ServerUnreachableError } from "@/data/errors";
import { parseServerTime } from "@/db/wire";
import type {
  InviteAnswer,
  InviteRefusal,
  SyncPage,
  SyncPushResult,
  SyncServer,
} from "@/types";

import { reportError } from "./sentry";
import { getSupabase } from "./supabase";

/**
 * The result of a request, or a throw. Without an error code the answer didn't come from the
 * database: no connection, a timeout, or a gateway's error page.
 */
function unwrap<T>({
  data,
  error,
}: {
  data: T;
  error: { code: string; message: string } | null;
}): NonNullable<T> {
  if (error && !error.code) throw new ServerUnreachableError(error.message);
  if (error) {
    throw new Error(`${error.code}: ${error.message}`, { cause: error });
  }
  if (data === null || data === undefined) throw new Error("Empty answer");
  return data;
}

/** The invite functions' answers (see `invites` in supabase/migrations). */
type InviteRow<T> = ({ status: "ok" } & T) | { status: InviteRefusal };

const answer = <Row extends object, T>(
  row: InviteRow<Row>,
  value: (row: Row) => T,
): InviteAnswer<T> =>
  row.status === "ok"
    ? { status: "ok", value: value(row as Row) }
    : { status: row.status };

/** The ledger's tables and the column that says which ledger a row is in. */
const WATCHED = [
  ["ledgers", "id"],
  ["ledger_members", "ledger_id"],
  ["cycles", "ledger_id"],
  ["categories", "ledger_id"],
  ["incomes", "ledger_id"],
  ["expenses", "ledger_id"],
] as const;

/** Topics are never reused: a channel being closed would be handed out again. */
let channelCount = 0;

/** Shared ledgers on Supabase, behind `SyncServer`. */
export const supabaseSyncServer: SyncServer = {
  getUserId: async () => {
    const { data, error } = await getSupabase().auth.getSession();
    // An expired token couldn't be renewed. Sign-in itself failing isn't retryable.
    if (error?.name === "AuthRetryableFetchError") {
      throw new ServerUnreachableError(error.message);
    }
    return data.session?.user.id ?? null;
  },

  listMemberships: async () => {
    const supabase = getSupabase();
    const userId = await supabaseSyncServer.getUserId();
    if (!userId) return [];
    const rows = unwrap(
      await supabase
        .from("ledger_members")
        .select("ledger_id, deleted_at, ledgers(deleted_at)")
        .eq("user_id", userId)
        .overrideTypes<
          {
            ledger_id: string;
            deleted_at: string | null;
            ledgers: { deleted_at: string | null } | null;
          }[],
          { merge: false }
        >(),
    );
    return rows.map((row) => ({
      ledgerId: row.ledger_id,
      isOpen:
        !row.deleted_at && row.ledgers !== null && !row.ledgers.deleted_at,
    }));
  },

  pull: async (ledgerId, since) =>
    unwrap(
      await getSupabase().rpc("pull_ledger", { ledger: ledgerId, since }),
    ) as SyncPage,

  push: async (changes) => {
    const results = unwrap(
      await getSupabase().rpc("push_changes", { changes }),
    ) as SyncPushResult[];
    if (results.length !== changes.length) {
      throw new Error("The server didn't answer for every row");
    }
    return results;
  },

  createInvite: async (ledgerId) =>
    answer(
      unwrap(
        await getSupabase().rpc("create_invite", { ledger: ledgerId }),
      ) as InviteRow<{ code: string; expires_at: string; spots_left: number }>,
      (row) => ({
        code: row.code,
        expiresAt: parseServerTime(row.expires_at),
        spotsLeft: row.spots_left,
      }),
    ),

  previewInvite: async (code) =>
    answer(
      unwrap(await getSupabase().rpc("preview_invite", { code })) as InviteRow<{
        ledger_id: string;
        name: string;
        icon: string;
        color: string;
        owner_name: string;
        initials: string[];
        period: { start_date: string; end_date: string | null } | null;
        joined: boolean;
      }>,
      (row) => ({
        ledgerId: row.ledger_id,
        name: row.name,
        icon: row.icon,
        color: row.color,
        ownerName: row.owner_name,
        initials: row.initials,
        period: row.period && {
          startDate: row.period.start_date,
          endDate: row.period.end_date,
        },
        joined: row.joined,
      }),
    ),

  acceptInvite: async (code) =>
    answer(
      unwrap(await getSupabase().rpc("accept_invite", { code })) as InviteRow<{
        ledger_id: string;
      }>,
      (row) => ({ ledgerId: row.ledger_id }),
    ),

  leaveLedger: async (ledgerId) => {
    // Returns nothing, so there's no data to unwrap.
    const { error } = await getSupabase().rpc("leave_ledger", {
      ledger: ledgerId,
    });
    if (error) unwrap({ data: null, error });
  },

  subscribe: (ledgerId, onChange) => {
    const supabase = getSupabase();
    const channel = supabase.channel(`ledger:${ledgerId}:${++channelCount}`, {
      // Subscribed only once changes really arrive, so the pull after it misses none.
      config: { postgres_changes_options: { wait: true } },
    });
    for (const [table, column] of WATCHED) {
      channel.on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table,
          filter: `${column}=eq.${ledgerId}`,
        },
        onChange,
      );
    }
    let closed = false;
    // Joining needs the user's token: right after a launch it may not be loaded yet.
    supabase.realtime
      .setAuth()
      .then(() => {
        if (closed) return;
        channel.subscribe((status) => {
          // Also after every reconnect, which the client does on its own.
          if (status === "SUBSCRIBED" && !closed) onChange();
        });
      })
      .catch((error: unknown) =>
        reportError("Couldn't listen for changes", error, "warning"),
      );
    return () => {
      closed = true;
      void supabase.removeChannel(channel);
    };
  },
};
