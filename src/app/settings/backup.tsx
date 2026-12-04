import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";

import {
  openFindBackup,
  openRestore,
} from "@/components/settings/backup-routes";
import { backupTimeLabel, fileSizeLabel } from "@/components/settings/labels";
import {
  SETTINGS_HREF,
  SettingsFootnote,
  SettingsLinkRow,
  SettingsPage,
} from "@/components/settings/settings-parts";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ListDivider, ListRow } from "@/components/ui/list-row";
import { Switch } from "@/components/ui/switch";
import { Text } from "@/components/ui/text";
import {
  BackupError,
  connectGoogleAccount,
  deleteDriveBackup,
  findDriveBackup,
  getGoogleAccount,
  runBackup,
  setAutoBackup,
  useDriveBackup,
} from "@/data";
import { triggerHaptic } from "@/lib/haptics";
import { reportError } from "@/lib/sentry";
import { showSnackbar } from "@/stores/snackbar.store";
import { useThemeColors } from "@/theme";
import type { GoogleAccount } from "@/types";

function showError(error: unknown, fallback: string) {
  if (!(error instanceof BackupError)) reportError(fallback, error);
  triggerHaptic("error");
  showSnackbar({
    message: error instanceof BackupError ? error.message : fallback,
    tone: "error",
  });
}

/**
 * Settings → Backup & restore: back up to the connected Google account's Drive (now, or
 * daily on its own), restore from it, or delete the backup. Without an account it offers
 * to connect one; connecting looks for a backup to restore, like WhatsApp, and otherwise
 * starts the first backup.
 */
export default function BackupSettings() {
  const router = useRouter();
  const colors = useThemeColors();
  const state = useDriveBackup();
  // undefined while the saved sign-in is being restored.
  const [account, setAccount] = useState<GoogleAccount | null | undefined>();
  const [busy, setBusy] = useState<"connect" | "check" | "delete" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const running = state.status === "running";

  useEffect(() => {
    let cancelled = false;
    getGoogleAccount().then(
      (found) => !cancelled && setAccount(found),
      () => !cancelled && setAccount(null),
    );
    return () => {
      cancelled = true;
    };
  }, [state.accountEmail]);

  const connect = async () => {
    setBusy("connect");
    try {
      const connected = await connectGoogleAccount();
      if (!connected) return;
      setAccount(connected);
      // Restore or skip an old phone's backup first; otherwise the first backup just starts.
      openFindBackup(router, { afterConnect: true });
    } catch (error) {
      showError(error, "Couldn’t connect your Google account. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const backUp = async () => {
    // First backup from this phone: a backup already on Drive (an old phone's) would be
    // replaced, so it must be restored or skipped first.
    if (!state.fileId) {
      setBusy("check");
      try {
        const { account: found, file } = await findDriveBackup();
        if (file) {
          showSnackbar({
            message: "Restore or skip the backup on Google Drive first",
          });
          openRestore(router, file, found.email);
          return;
        }
      } catch (error) {
        showError(error, "Couldn’t reach Google Drive. Try again later.");
        return;
      } finally {
        setBusy(null);
      }
    }
    const result = await runBackup();
    if (result.ok) {
      triggerHaptic("medium");
      showSnackbar({ message: "Backup complete", tone: "success" });
    } else {
      showError(new BackupError(result.message), result.message);
    }
  };

  const remove = async () => {
    setConfirmDelete(false);
    setBusy("delete");
    try {
      await deleteDriveBackup();
      showSnackbar({
        message: "Backup deleted",
        tone: "success",
        icon: "delete",
      });
    } catch (error) {
      showError(
        error,
        "Couldn’t delete the backup right now. Try again later.",
      );
    } finally {
      setBusy(null);
    }
  };

  if (account === undefined) {
    return (
      <SettingsPage title="Backup & restore" backTo={SETTINGS_HREF}>
        <View className="items-center py-16">
          <ActivityIndicator color={colors.brand} />
        </View>
      </SettingsPage>
    );
  }

  if (account === null) {
    return (
      <SettingsPage title="Backup & restore" backTo={SETTINGS_HREF}>
        <Card className="items-start">
          <Text variant="body" className="font-extrabold">
            Back up to Google Drive
          </Text>
          <Text variant="caption" className="leading-[19px]">
            Connect a Google account to keep a copy of your data on Google
            Drive, and bring it back on a new phone. Cowrie works the same
            without one.
          </Text>
          <Button
            size="action"
            className="mt-1 self-stretch"
            disabled={busy !== null}
            onPress={connect}
          >
            {busy === "connect" ? "Connecting…" : "Connect Google account"}
          </Button>
        </Card>
        <SettingsFootnote>
          The backup goes to a private folder on your Drive that only Cowrie can
          open.
        </SettingsFootnote>
      </SettingsPage>
    );
  }

  const disabled = running || busy !== null;
  const lastBackup = state.lastBackupAt
    ? [
        backupTimeLabel(state.lastBackupAt, new Date()),
        state.size !== null ? fileSizeLabel(state.size) : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : "Not backed up yet";

  return (
    <SettingsPage title="Backup & restore" backTo={SETTINGS_HREF}>
      <Card className="items-stretch">
        <View className="gap-0.5">
          <Text variant="caption">Last backup</Text>
          <Text variant="body" className="font-extrabold">
            {running ? "Backing up…" : lastBackup}
          </Text>
          {state.status === "failed" && state.error ? (
            <Text variant="caption" className="text-destructive">
              {`Latest backup failed. ${state.error}`}
            </Text>
          ) : null}
        </View>
        <View className="mt-1 flex-row gap-2.5">
          <Button
            size="action"
            className="flex-1"
            disabled={disabled}
            onPress={backUp}
          >
            {running || busy === "check" ? (
              <ActivityIndicator color={colors.primaryForeground} />
            ) : null}
            <Text>{running ? "Backing up…" : "Back up now"}</Text>
          </Button>
          <Button
            variant="lilac"
            size="action"
            className="flex-1"
            disabled={disabled}
            onPress={() => openFindBackup(router)}
          >
            Restore
          </Button>
        </View>
      </Card>

      <Card variant="list" className="mt-2">
        <ListRow
          title="Daily auto backup"
          subtitle="Once a day, when you open Cowrie"
          className="pl-4"
          trailing={
            <Switch
              checked={state.autoBackup}
              onCheckedChange={setAutoBackup}
              disabled={running}
            />
          }
        />
        <ListDivider className="ml-[60px]" />
        <SettingsLinkRow
          icon="account"
          hue="blue"
          title="Google account"
          subtitle={account.email}
          onPress={() => router.navigate("/settings/account")}
        />
      </Card>
      <SettingsFootnote>
        The backup holds your cycles, income, expenses, categories and settings,
        in a private folder on your Drive that only Cowrie can open.
      </SettingsFootnote>

      {state.fileId || state.lastBackupAt ? (
        <Button
          variant="destructiveSoft"
          size="action"
          className="mt-4"
          disabled={disabled}
          onPress={() => setConfirmDelete(true)}
        >
          {busy === "delete" ? "Deleting…" : "Delete backup"}
        </Button>
      ) : null}

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete backup?</AlertDialogTitle>
            <AlertDialogDescription>
              The backup is removed from Google Drive and daily auto backup
              turns off. The data on this phone stays. You won’t be able to
              restore this backup on a new phone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              <Text>Cancel</Text>
            </AlertDialogCancel>
            <AlertDialogAction variant="destructive" onPress={remove}>
              <Text>Delete</Text>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SettingsPage>
  );
}
