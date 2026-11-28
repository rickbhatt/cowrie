import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import { openFindBackup } from "@/components/settings/backup-routes";
import {
  SettingsFootnote,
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
import { Text } from "@/components/ui/text";
import {
  BackupError,
  connectGoogleAccount,
  disconnectGoogleAccount,
  getDriveBackupState,
  getGoogleAccount,
} from "@/data";
import { triggerHaptic } from "@/lib/haptics";
import { showSnackbar } from "@/stores/snackbar.store";
import { ICONS, useThemeColors } from "@/theme";
import type { GoogleAccount } from "@/types";

/**
 * Settings → Backup & restore → Google account: who backups go to, and Disconnect (signs out
 * and revokes Drive access; the backup on Drive stays). Without an account, Connect.
 */
export default function AccountSettings() {
  const router = useRouter();
  const colors = useThemeColors();
  const [account, setAccount] = useState<GoogleAccount | null | undefined>();
  const [busy, setBusy] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getGoogleAccount().then(
      (found) => !cancelled && setAccount(found),
      () => !cancelled && setAccount(null),
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const fail = (error: unknown) => {
    triggerHaptic("error");
    showSnackbar({
      message:
        error instanceof BackupError
          ? error.message
          : "Something went wrong. Try again.",
      tone: "error",
    });
  };

  const connect = async () => {
    setBusy(true);
    try {
      const connected = await connectGoogleAccount();
      if (!connected) return;
      setAccount(connected);
      showSnackbar({ message: "Google account connected", tone: "success" });
      if (!getDriveBackupState().fileId) {
        openFindBackup(router, { offerBackup: true });
      }
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async () => {
    setConfirmDisconnect(false);
    setBusy(true);
    try {
      await disconnectGoogleAccount();
      setAccount(null);
      showSnackbar({ message: "Google account disconnected", tone: "success" });
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SettingsPage title="Google account">
      {account === undefined ? (
        <View className="items-center py-16">
          <ActivityIndicator color={colors.brand} />
        </View>
      ) : account ? (
        <>
          <Card className="flex-row items-center gap-3.5">
            {account.photo ? (
              <Image
                source={{ uri: account.photo }}
                style={{ width: 48, height: 48, borderRadius: 24 }}
              />
            ) : (
              <View className="size-12 items-center justify-center rounded-full bg-raised">
                <DynamicIcon
                  {...ICONS.account}
                  size={26}
                  className="text-muted-foreground"
                />
              </View>
            )}
            <View className="min-w-0 flex-1 gap-0.5">
              <Text variant="body" className="font-extrabold" numberOfLines={1}>
                {account.name ?? "Google account"}
              </Text>
              <Text variant="caption" numberOfLines={1}>
                {account.email}
              </Text>
            </View>
          </Card>
          <Button
            variant="destructiveSoft"
            size="action"
            className="mt-4"
            disabled={busy}
            onPress={() => setConfirmDisconnect(true)}
          >
            Disconnect
          </Button>
        </>
      ) : (
        <Button size="action" disabled={busy} onPress={connect}>
          {busy ? "Connecting…" : "Connect Google account"}
        </Button>
      )}
      <SettingsFootnote>
        A Google account is only used to back up and restore. Cowrie keeps
        working without one; your data stays on this phone.
      </SettingsFootnote>

      <AlertDialog open={confirmDisconnect} onOpenChange={setConfirmDisconnect}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disconnect account?</AlertDialogTitle>
            <AlertDialogDescription>
              Backups stop until you connect a Google account again. The backup
              already on Google Drive isn’t deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              <Text>Cancel</Text>
            </AlertDialogCancel>
            <AlertDialogAction variant="destructive" onPress={disconnect}>
              <Text>Disconnect</Text>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SettingsPage>
  );
}
