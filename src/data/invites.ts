import { getLedger } from "@/db/queries/ledgers.queries";
import {
  getStoredRow,
  getSyncLedger,
  listSyncLedgers,
} from "@/db/queries/sync.queries";
import { getUser } from "@/db/queries/users.queries";
import * as mutations from "@/db/mutations/sync.mutations";
import { reportError } from "@/lib/sentry";
import type {
  Executor,
  Invite,
  InviteAnswer,
  InvitePreview,
  InviteProblem,
  LedgerMember,
  RemovedFromLedger,
  SyncServer,
} from "@/types";

import { getDatabase, getSyncServer, write } from "./database";
import { InviteError, NotFoundError, ServerUnreachableError } from "./errors";
import { useLiveQuery } from "./live-query";
import { getSession } from "./session";
import { shareLedger, syncNow, withSyncPaused } from "./sync";
import {
  dropLedgerContents,
  readRemovedIds,
  readSyncUser,
  saveRemovedIds,
} from "./synced-ledgers";

/*
 * Who's in a shared ledger: inviting, joining, removing and leaving. The server decides about
 * invites, so those need a connection; removing someone works offline, like other changes.
 */

const MESSAGES: Record<InviteProblem, string> = {
  invalid: "That code doesn’t work. Check it with the ledger’s owner.",
  expired: "That code has expired. Ask the ledger’s owner for a new one.",
  full: "That ledger is full: it has 6 people already.",
  locked: "Sharing is paused for that ledger. Its owner needs Cowrie Plus.",
  too_many: "Too many wrong codes. Try again in an hour.",
  offline: "Couldn’t reach the server. Check your connection and try again.",
  signed_out: "Sign in with Google first.",
  failed: "Something went wrong. Try again.",
};

const problem = (kind: InviteProblem) => new InviteError(kind, MESSAGES[kind]);

/** Runs `work` against the server, with every failure as an `InviteError`. */
async function ask<T>(work: (server: SyncServer) => Promise<T>): Promise<T> {
  try {
    const server = getSyncServer();
    const userId = readSyncUser(getDatabase());
    if (!server || !userId || (await server.getUserId()) !== userId) {
      throw problem("signed_out");
    }
    return await work(server);
  } catch (error) {
    if (error instanceof InviteError) throw error;
    if (error instanceof ServerUnreachableError) throw problem("offline");
    reportError("An invite failed", error, "warning");
    throw problem("failed");
  }
}

function valueOf<T>(answer: InviteAnswer<T>): T {
  if (answer.status !== "ok") throw problem(answer.status);
  return answer.value;
}

/** Whether the user can share and join ledgers now: signed in, on the server too. */
export function canShare(): boolean {
  return readSyncUser(getDatabase()) !== null;
}

/** `canShare`, live. */
export function useCanShare(): boolean {
  return useLiveQuery(["settings"], (db) => readSyncUser(db) !== null, []);
}

/**
 * An invite to one of the user's ledgers, which becomes a shared one if it isn't yet. Throws
 * an `InviteError`.
 */
export function createInvite(ledgerId: string): Promise<Invite> {
  return ask(async (server) => {
    shareLedger(ledgerId);
    // The server can't invite anyone to a ledger it doesn't have.
    if (!(await syncNow())) throw problem("offline");
    return valueOf(await server.createInvite(ledgerId));
  });
}

/** What a code is for, before joining. Throws an `InviteError`. */
export function previewInvite(code: string): Promise<InvitePreview> {
  return ask(async (server) => valueOf(await server.previewInvite(code)));
}

/**
 * Joins the ledger a code is for and brings it to this phone. `arrived` is false if that
 * failed after joining: sync brings it later. Throws an `InviteError`.
 */
export function joinLedger(
  code: string,
): Promise<{ ledgerId: string; arrived: boolean }> {
  return ask(async (server) => {
    const { ledgerId } = valueOf(await server.acceptInvite(code));
    await syncNow();
    const db = getDatabase();
    const arrived =
      (getSyncLedger(db, ledgerId)?.cursor ?? null) !== null &&
      getLedger(db, ledgerId) !== undefined;
    return { ledgerId, arrived };
  });
}

function getMember(db: Executor, ledgerId: string, userId: string) {
  return getStoredRow(db, "ledger_members", ledgerId, userId) as
    LedgerMember | undefined;
}

/**
 * Removes someone from a ledger the user owns. What they added stays. Their phone drops the
 * ledger when it next syncs, and codes made before stop working.
 */
export function removeMember(ledgerId: string, userId: string): void {
  write(["ledgers"], (tx) => {
    const ledger = getLedger(tx, ledgerId);
    if (!ledger || ledger.deletedAt)
      throw new NotFoundError("Ledger", ledgerId);
    if (ledger.ownerId !== getSession(tx).userId) {
      throw new Error("Only a ledger's owner can remove people");
    }
    const member = getMember(tx, ledgerId, userId);
    if (!member || member.deletedAt) throw new NotFoundError("Member", userId);
    if (member.role === "owner") throw new Error("The owner can't be removed");
    const now = Date.now();
    mutations.putStoredRow(tx, "ledger_members", {
      ...member,
      deletedAt: new Date(now),
      // The join is dated by the server's clock, which may be ahead: the removal must win.
      updatedAt: new Date(Math.max(now, member.updatedAt.getTime() + 1)),
    });
  });
}

/**
 * Leaves someone else's ledger, which goes from this phone; what the user added stays for the
 * others, so it's sent first. Throws an `InviteError`.
 */
export function leaveLedger(ledgerId: string): Promise<void> {
  return ask(async (server) => {
    if (!(await syncNow())) throw problem("offline");
    // A sync in between would take this for being removed.
    await withSyncPaused(async () => {
      await server.leaveLedger(ledgerId);
      write(["ledgers", "settings", "expenses"], (tx) => {
        const { userId } = getSession(tx);
        const member = getMember(tx, ledgerId, userId);
        dropLedgerContents(tx, ledgerId);
        if (!member) return;
        mutations.putStoredRow(tx, "ledger_members", {
          ...member,
          deletedAt: new Date(),
        });
      });
    });
  });
}

function readRemoved(db: Executor): RemovedFromLedger | null {
  const following = new Set(listSyncLedgers(db).map((l) => l.ledgerId));
  for (const ledgerId of readRemovedIds(db)) {
    const ledger = getLedger(db, ledgerId);
    // Invited back since, or gone with an account.
    if (!ledger || following.has(ledgerId)) continue;
    return {
      ledgerId,
      ledger: ledger.name,
      owner: getUser(db, ledger.ownerId)?.name ?? "The owner",
    };
  }
  return null;
}

/** The first ledger the user was removed from and hasn't been told about, live. */
export function useRemovedFromLedger(): RemovedFromLedger | null {
  return useLiveQuery(["settings", "ledgers"], readRemoved, []);
}

/** The user has been told they were removed from a ledger. */
export function dismissRemovedFromLedger(ledgerId: string): void {
  write(["settings"], (tx) =>
    saveRemovedIds(
      tx,
      readRemovedIds(tx).filter((id) => id !== ledgerId),
    ),
  );
}
