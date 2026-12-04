import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import {
  StatusScreen,
  useBackTwiceToExit,
  useBlockBack,
} from "@/components/settings/backup-parts";
import { fileFromParams } from "@/components/settings/backup-routes";
import { backupTimeLabel, fileSizeLabel } from "@/components/settings/labels";
import { restartApp } from "@/components/settings/restart-app";
import { SettingsPage } from "@/components/settings/settings-parts";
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
import { Text } from "@/components/ui/text";
import {
  applyRestore,
  BackupError,
  prepareDriveRestore,
  skipDriveBackup,
} from "@/data";
import { triggerHaptic } from "@/lib/haptics";
import { reportError } from "@/lib/sentry";
import { showSnackbar } from "@/stores/snackbar.store";
import { ICONS, useThemeColors } from "@/theme";
import type { RestoreParams } from "@/types";

/** Long enough to read the failure before the restart. */
const RESTART_AFTER_FAILURE_MS = 2000;

/**
 * A backup found on Drive (after connecting an account, or from Backup & restore). Restore
 * brings it in, keeping the data on this phone, and restarts. Skip hands the Drive file to
 * this phone, so its next backup replaces it, like WhatsApp's prompt. Going back decides
 * later: until then this phone won't back up over it. Right after connecting (`required`)
 * there's no going back: Restore or Skip, or Android's back twice to exit the app.
 */
export default function RestoreBackup() {
  const router = useRouter();
  const colors = useThemeColors();
  const params = useLocalSearchParams<RestoreParams>();
  const file = fileFromParams(params);
  const required = params.required === "1";
  const [restoring, setRestoring] = useState(false);
  const [confirmSkip, setConfirmSkip] = useState(false);

  useBlockBack(restoring);
  useBackTwiceToExit(required && !restoring);

  const restart = () =>
    void restartApp({ background: colors.background, spinner: colors.brand });

  const restore = async () => {
    if (restoring) return;
    setRestoring(true);
    let prepared;
    try {
      prepared = await prepareDriveRestore(file);
    } catch (error) {
      if (!(error instanceof BackupError)) {
        reportError("Couldn't prepare the restore", error);
      }
      triggerHaptic("error");
      showSnackbar({
        message:
          error instanceof BackupError
            ? error.message
            : "Couldn’t restore this backup. Try again later.",
        tone: "error",
      });
      setRestoring(false);
      return;
    }
    try {
      applyRestore(prepared);
      restart();
    } catch (error) {
      reportError("Couldn't apply the restore", error);
      // The old file is back; the restart opens it unchanged.
      showSnackbar({
        message: "Couldn’t restore the backup. The app will restart.",
        tone: "error",
      });
      setTimeout(restart, RESTART_AFTER_FAILURE_MS);
    }
  };

  const skip = () => {
    setConfirmSkip(false);
    skipDriveBackup(file);
    router.back();
  };

  if (restoring) {
    return (
      <StatusScreen
        loading
        title="Restoring"
        description="Downloading your backup and adding this phone’s data to it. Cowrie restarts when it’s done."
      />
    );
  }

  return (
    <SettingsPage title="Restore backup" back={!required}>
      {/* iOS has no back button to catch; its swipe back is turned off instead. */}
      <Stack.Screen options={{ gestureEnabled: !required }} />
      <Card>
        <View className="flex-row items-center gap-2">
          <DynamicIcon {...ICONS.cloud} size={20} className="text-brand" />
          <Text variant="body" className="font-extrabold">
            Backup found
          </Text>
        </View>
        <View className="gap-0.5">
          <Text variant="body">
            {`Last backup ${backupTimeLabel(file.modifiedTime, new Date())}`}
          </Text>
          <Text variant="caption">{fileSizeLabel(file.size)}</Text>
          <Text variant="caption" numberOfLines={1}>
            {params.accountEmail}
          </Text>
        </View>
      </Card>

      <Card className="mt-2 border-destructive/30 bg-destructive-soft">
        <Text variant="body" className="font-extrabold">
          If you skip, you can’t restore this backup later.
        </Text>
        <Text variant="caption" className="leading-[19px]">
          Your next backup replaces it on Google Drive. If you restore, the data
          already on this phone is kept and added to the backup.
        </Text>
      </Card>

      <View className="mt-4 gap-2.5">
        <Button size="action" onPress={restore}>
          Restore
        </Button>
        <Button
          variant="destructiveSoft"
          size="action"
          onPress={() => setConfirmSkip(true)}
        >
          Skip
        </Button>
      </View>

      <AlertDialog open={confirmSkip} onOpenChange={setConfirmSkip}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Skip restore?</AlertDialogTitle>
            <AlertDialogDescription>
              You won’t be able to restore this backup later. Your next backup
              replaces it on Google Drive.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              <Text>Cancel</Text>
            </AlertDialogCancel>
            <AlertDialogAction variant="destructive" onPress={skip}>
              <Text>Skip</Text>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SettingsPage>
  );
}
