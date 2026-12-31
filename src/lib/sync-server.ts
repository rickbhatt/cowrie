import { ServerUnreachableError } from "@/data/errors";
import type { SyncPage, SyncPushResult, SyncServer } from "@/types";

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
