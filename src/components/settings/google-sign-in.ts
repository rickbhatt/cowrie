import { BackupError, connectGoogleAccount } from "@/data";
import { triggerHaptic } from "@/lib/haptics";
import { reportError } from "@/lib/sentry";
import { showSnackbar } from "@/stores/snackbar.store";
import type { GoogleAccount } from "@/types";

/** Shows a failed account or backup action: a BackupError's message, else `fallback`. */
export function showAccountError(error: unknown, fallback: string): void {
  if (!(error instanceof BackupError)) reportError(fallback, error);
  triggerHaptic("error");
  showSnackbar({
    message: error instanceof BackupError ? error.message : fallback,
    tone: "error",
  });
}

/**
 * The app's Google sign-in (Settings › Account, and Backup & restore while signed out):
 * Google's account picker, then "Signed in as …". Returns the account, or null if the user
 * backed out or it failed (the error is shown).
 */
export async function signInWithGoogle(): Promise<GoogleAccount | null> {
  try {
    const account = await connectGoogleAccount();
    if (!account) return null;
    triggerHaptic("success");
    showSnackbar({ message: `Signed in as ${account.email}`, tone: "success" });
    return account;
  } catch (error) {
    showAccountError(error, "Couldn’t sign in with Google. Try again.");
    return null;
  }
}
