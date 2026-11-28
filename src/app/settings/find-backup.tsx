import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";

import { StatusScreen, useBlockBack } from "@/components/settings/backup-parts";
import { openRestore } from "@/components/settings/backup-routes";
import { Button } from "@/components/ui/button";
import { BackupError, findDriveBackup, runBackup } from "@/data";
import { ICONS } from "@/theme";

type Status =
  "checking" | "none" | "error" | "backing-up" | "backed-up" | "backup-failed";

const CHECK_FAILED = "Couldn’t reach Google Drive. Try again later.";

/**
 * Full-screen Drive check (from connecting an account, or Restore). The user can't leave
 * while it runs; a found backup replaces this screen with Restore. With `offerBackup`, "No
 * backup found" offers to back up this phone's data now.
 */
export default function FindBackup() {
  const router = useRouter();
  const { offerBackup } = useLocalSearchParams<{ offerBackup?: string }>();
  const [status, setStatus] = useState<Status>("checking");
  const [message, setMessage] = useState<string | null>(null);
  // Bumped by Retry to check again.
  const [attempt, setAttempt] = useState(0);

  useBlockBack(status === "checking" || status === "backing-up");

  useEffect(() => {
    let cancelled = false;
    findDriveBackup().then(
      ({ account, file }) => {
        if (cancelled) return;
        if (file) openRestore(router, file, account.email, { replace: true });
        else setStatus("none");
      },
      (error: unknown) => {
        if (cancelled) return;
        setMessage(error instanceof BackupError ? error.message : CHECK_FAILED);
        setStatus("error");
      },
    );
    return () => {
      cancelled = true;
    };
  }, [attempt, router]);

  const backUp = async () => {
    setStatus("backing-up");
    const result = await runBackup();
    if (result.ok) {
      setStatus("backed-up");
    } else {
      setMessage(result.message);
      setStatus("backup-failed");
    }
  };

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
    case "backing-up":
      return (
        <StatusScreen
          loading
          title="Backing up"
          description="Uploading your data to Google Drive…"
        />
      );
    case "backed-up":
      return (
        <StatusScreen
          icon={ICONS.cloudDone}
          title="Backup complete"
          description="Your data is backed up to Google Drive."
        >
          {close("Done", true)}
        </StatusScreen>
      );
    case "backup-failed":
      return (
        <StatusScreen
          icon={ICONS.alert}
          tone="destructive"
          title="Backup failed"
          description={
            message ?? "Couldn’t back up right now. Try again later."
          }
        >
          <Button size="action" onPress={backUp}>
            Try again
          </Button>
          {close()}
        </StatusScreen>
      );
    case "none":
      return offerBackup === "1" ? (
        <StatusScreen
          icon={ICONS.cloudUpload}
          title="No backup found"
          description="This Google account has no Cowrie backup yet. Back up the data on this phone now?"
        >
          <Button size="action" onPress={backUp}>
            Back up now
          </Button>
          {close("Not now")}
        </StatusScreen>
      ) : (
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
