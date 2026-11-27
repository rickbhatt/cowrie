import { useEffect, useRef, useState } from "react";

import {
  pickBackupFile,
  restartApp,
  shareBackupFile,
} from "@/components/settings/backup-file";
import { restoreDescription } from "@/components/settings/labels";
import {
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
import { Card } from "@/components/ui/card";
import { ListDivider } from "@/components/ui/list-row";
import { Text } from "@/components/ui/text";
import {
  applyRestore,
  BackupError,
  cancelRestore,
  exportBackup,
  prepareRestore,
  useToday,
} from "@/data";
import { triggerHaptic } from "@/lib/haptics";
import { showSnackbar } from "@/stores/snackbar.store";
import { useThemeColors } from "@/theme";
import type { PreparedRestore } from "@/types";

/** Long enough to read the failure before the restart. */
const RESTART_AFTER_FAILURE_MS = 2000;

function showFailure(error: unknown, fallback: string) {
  triggerHaptic("error");
  showSnackbar({
    message: error instanceof BackupError ? error.message : fallback,
    tone: "error",
  });
}

/**
 * Settings → Backup & restore: export a copy of the database through the share sheet, or
 * pick a backup file and, after "Restore this backup?", restore it (this phone's data is
 * merged in) and restart.
 */
export default function BackupSettings() {
  const today = useToday();
  const colors = useThemeColors();
  const [pending, setPending] = useState<PreparedRestore | null>(null);
  // One file operation at a time (the share sheet and picker can take a while to return).
  const busy = useRef(false);
  // Set once the swap starts, so closing the dialog doesn't discard the file being used.
  const restoring = useRef(false);

  const run = async (work: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    try {
      await work();
    } finally {
      busy.current = false;
    }
  };

  const shareBackup = () =>
    run(async () => {
      try {
        await shareBackupFile(exportBackup(today));
      } catch (error) {
        showFailure(error, "Couldn’t export the backup");
      }
    });

  const pickBackup = () =>
    run(async () => {
      try {
        const uri = await pickBackupFile();
        if (uri !== null) setPending(await prepareRestore(uri));
      } catch (error) {
        showFailure(error, "Couldn’t open that file");
      }
    });

  /*
   * The prepared file is dropped when the dialog lets go of it without a restore. That
   * runs as effect cleanup, after the press handler: the dialog's Restore button closes
   * the dialog (cancel) before calling confirmRestore, so dropping it in cancel would
   * delete the file the restore is about to swap in.
   */
  useEffect(() => {
    if (!pending) return;
    return () => {
      if (!restoring.current) cancelRestore(pending);
    };
  }, [pending]);

  const cancel = () => {
    if (restoring.current) return;
    setPending(null);
  };

  /**
   * Swaps the file in and restarts straight away: nothing may read the database once it's
   * closed. If the swap fails, the old file is back; the user is told, and the restart
   * opens it unchanged.
   */
  const confirmRestore = () => {
    if (!pending || restoring.current) return;
    restoring.current = true;
    const restart = () =>
      void restartApp({ background: colors.background, spinner: colors.brand });
    try {
      applyRestore(pending);
      restart();
    } catch (error) {
      showFailure(error, "Couldn’t restore the backup. The app will restart.");
      setTimeout(restart, RESTART_AFTER_FAILURE_MS);
    }
  };

  return (
    <SettingsPage title="Backup & restore">
      <Card variant="list">
        <SettingsLinkRow
          icon="export"
          hue="blue"
          title="Export backup"
          subtitle="Save all your data to a file"
          chevron={false}
          onPress={shareBackup}
        />
        <ListDivider className="ml-[60px]" />
        <SettingsLinkRow
          icon="restore"
          hue="teal"
          title="Restore from a file"
          subtitle="Bring back your data from a backup"
          chevron={false}
          onPress={pickBackup}
        />
      </Card>
      <SettingsFootnote>
        A backup holds your cycles, income, expenses, categories and settings.
        Keep it somewhere off this phone, like Google Drive.
      </SettingsFootnote>

      <AlertDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) cancel();
        }}
      >
        {pending ? (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Restore this backup?</AlertDialogTitle>
              <AlertDialogDescription>
                {restoreDescription(pending.preview)}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>
                <Text>Cancel</Text>
              </AlertDialogCancel>
              <AlertDialogAction onPress={confirmRestore}>
                <Text>Restore</Text>
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        ) : null}
      </AlertDialog>
    </SettingsPage>
  );
}
