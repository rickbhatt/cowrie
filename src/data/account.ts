import { SETTING_KEYS } from "@/db/models/settings.models";
import { setSetting } from "@/db/mutations/settings.mutations";
import { changeUserId } from "@/db/mutations/users.mutations";
import { getSetting } from "@/db/queries/settings.queries";
import { getUser } from "@/db/queries/users.queries";
import { reportError } from "@/lib/sentry";
import type { Executor, GoogleAccount } from "@/types";

import { getAccountServer, getBackupCloud, write } from "./database";
import { getSession } from "./session";
import { keepOwnLedgersOnly, removeSharedLedgers } from "./synced-ledgers";

/*
 * The account on the server, for shared ledgers. Signing in with Google also signs in there,
 * and the local user takes the account's id, so what this phone writes is already the
 * account's when a ledger is shared. The Personal ledger and goals still never leave the
 * phone. Signing out changes no rows: the data stays, under the same id. Signing in with
 * another account later moves it to that one, except the shared ledgers: those are the old
 * account's, and leave this phone.
 */

/** Makes the local user, with all their rows, the account's user. */
export function adoptLocalUser(
  tx: Executor,
  accountUserId: string,
  name: string | null,
): void {
  const { userId } = getSession(tx);
  if (userId !== accountUserId) {
    changeUserId(tx, userId, accountUserId, name);
    setSetting(tx, SETTING_KEYS.localUserId, accountUserId);
  }
  setSetting(tx, SETTING_KEYS.accountUserId, accountUserId);
}

/**
 * After a restore's merge: while this phone (`live`) is signed in, the restored data belongs
 * to its account, whoever the backup's user was (e.g. from before they first signed in).
 */
export function adoptRestoredUser(restored: Executor, live: Executor): void {
  const accountUserId = getSetting(live, SETTING_KEYS.accountUserId);
  if (!accountUserId) return;
  const name = getUser(live, accountUserId)?.name ?? null;
  adoptLocalUser(restored, accountUserId, name);
}

/**
 * Signs in to the server as the Google account just signed in, and has it adopt the local
 * user. Does nothing in a build without server sign-in. Throws if it fails.
 */
export async function signInToServer(account: GoogleAccount): Promise<boolean> {
  const idToken = await getBackupCloud().getIdToken();
  if (!idToken) return false;
  const userId = await getAccountServer().signIn(idToken);
  write(
    [
      "ledgers",
      "cycles",
      "categories",
      "expenses",
      "incomes",
      "goals",
      "goal_entries",
      "settings",
    ],
    (tx) => {
      if (getSession(tx).userId !== userId) removeSharedLedgers(tx);
      adoptLocalUser(tx, userId, account.name);
    },
  );
  return true;
}

/**
 * Deletes the signed-in account on the server, and its shared ledgers with it. On this phone
 * the ledgers the user owned stay, no longer shared; other people's go. Call it with sync
 * paused: a sync in between would bring the deletion here. Throws if the server can't be
 * reached, with nothing changed.
 */
export async function deleteServerAccount(): Promise<void> {
  await getAccountServer().deleteAccount();
  write(
    ["ledgers", "cycles", "categories", "expenses", "incomes", "settings"],
    keepOwnLedgersOnly,
  );
}

/** Ends this phone's session on the server. Never throws: signing out always works. */
export async function signOutOfServer(): Promise<void> {
  try {
    await getAccountServer().signOut();
  } catch (error) {
    reportError("Couldn't tell the server about signing out", error, "warning");
  }
}

/**
 * `signInToServer` for signing in: a server that can't be reached doesn't stop Drive backup,
 * which needs only Google. Any session left from another account is ended.
 */
export async function trySignInToServer(account: GoogleAccount): Promise<void> {
  try {
    if (await signInToServer(account)) return;
  } catch (error) {
    reportError("Couldn't sign in to the server", error, "warning");
  }
  await signOutOfServer();
}
