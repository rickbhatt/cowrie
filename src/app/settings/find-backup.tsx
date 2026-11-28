import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";

import { StatusScreen, useBlockBack } from "@/components/settings/backup-parts";
import { openRestore } from "@/components/settings/backup-routes";
import { Button } from "@/components/ui/button";
import { BackupError, checkDriveAfterConnect, findDriveBackup } from "@/data";
import { ICONS } from "@/theme";

type Status = "checking" | "none" | "error";

const CHECK_FAILED = "Couldn’t reach Google Drive. Try again later.";

/**
 * Full-screen Drive check (from connecting an account, or Restore). The user can't leave
 * while it runs; a found backup replaces this screen with Restore. With `afterConnect`, only
 * a backup this phone doesn't own opens Restore, and the user must restore or skip it;
 * otherwise the screen closes and the first backup (or a due daily one) starts on its own.
 */
export default function FindBackup() {
  const router = useRouter();
  const { afterConnect } = useLocalSearchParams<{ afterConnect?: string }>();
  const [status, setStatus] = useState<Status>("checking");
  const [message, setMessage] = useState<string | null>(null);
  // Bumped by Retry to check again.
  const [attempt, setAttempt] = useState(0);

  useBlockBack(status === "checking");

  useEffect(() => {
    let cancelled = false;
    const fail = (error: unknown) => {
      if (cancelled) return;
      setMessage(error instanceof BackupError ? error.message : CHECK_FAILED);
      setStatus("error");
    };
    if (afterConnect === "1") {
      checkDriveAfterConnect().then((found) => {
        if (cancelled) return;
        if (found) {
          openRestore(router, found.file, found.account.email, {
            replace: true,
            required: true,
          });
        } else {
          router.back();
        }
      }, fail);
    } else {
      findDriveBackup().then(({ account, file }) => {
        if (cancelled) return;
        if (file) openRestore(router, file, account.email, { replace: true });
        else setStatus("none");
      }, fail);
    }
    return () => {
      cancelled = true;
    };
  }, [afterConnect, attempt, router]);

  const close = (label = "Close", primary = false) => (
    <Button
      variant={primary ? "default" : "neutral"}
      size="action"
      onPress={() => router.back()}
    >
      {label}
    </Button>
  );

  switch (status) {
    case "checking":
      return (
        <StatusScreen
          loading
          title="Checking Google Drive"
          description="Looking for a backup of your data…"
        />
      );
    case "none":
      return (
        <StatusScreen
          icon={ICONS.cloudOff}
          tone="muted"
          title="No backup found"
          description="This Google account has no Cowrie backup yet."
        >
          {close("Close", true)}
        </StatusScreen>
      );
    case "error":
      return (
        <StatusScreen
          icon={ICONS.alert}
          tone="destructive"
          title="Couldn’t check Google Drive"
          description={message ?? CHECK_FAILED}
        >
          <Button
            size="action"
            onPress={() => {
              setStatus("checking");
              setAttempt((n) => n + 1);
            }}
          >
            Retry
          </Button>
          {close()}
        </StatusScreen>
      );
  }
}
