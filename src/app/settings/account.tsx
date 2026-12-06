import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import {
  showAccountError,
  signInWithGoogle,
} from "@/components/settings/google-sign-in";
import { backupRowCaption } from "@/components/settings/labels";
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
import { ListSectionLabel } from "@/components/ui/list-row";
import { Text } from "@/components/ui/text";
import {
  deleteGoogleAccount,
  disconnectGoogleAccount,
  useDriveBackup,
  useGoogleAccount,
  usePlusActive,
} from "@/data";
import { triggerHaptic } from "@/lib/haptics";
import { showSnackbar } from "@/stores/snackbar.store";
import { ICONS, useThemeColors } from "@/theme";

type Busy = "signIn" | "signOut" | "delete" | null;

/**
 * Settings › Account: the Google account Cowrie is signed in with, used for shared ledgers
 * and Drive backup. Signed in: who it is, what uses it, Sign out and Delete account (each
 * confirmed first). Signed out: Sign in with Google. Cowrie works the same without one.
 */
export default function AccountSettings() {
  const router = useRouter();
  const colors = useThemeColors();
  const account = useGoogleAccount();
  const backup = useDriveBackup();
  const plusActive = usePlusActive();
  const [busy, setBusy] = useState<Busy>(null);
  const [confirm, setConfirm] = useState<"signOut" | "delete" | null>(null);

  const signIn = async () => {
    setBusy("signIn");
    await signInWithGoogle();
    setBusy(null);
  };

  const signOut = async () => {
    setConfirm(null);
    setBusy("signOut");
    try {
      await disconnectGoogleAccount();
      triggerHaptic("medium");
      showSnackbar({ message: "Signed out", tone: "success", icon: "signOut" });
    } catch (error) {
      showAccountError(error, "Couldn’t sign out. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    setConfirm(null);
    setBusy("delete");
    try {
      if (await deleteGoogleAccount()) {
        triggerHaptic("medium");
        showSnackbar({
          message: "Account deleted",
          tone: "success",
          icon: "delete",
        });
      }
    } catch (error) {
      showAccountError(
        error,
        "Couldn’t delete your account right now. Try again later.",
      );
    } finally {
      setBusy(null);
    }
  };

  if (account === undefined) {
    return (
      <SettingsPage title="Account" backTo={SETTINGS_HREF}>
        <View className="items-center py-16">
          <ActivityIndicator color={colors.brand} />
        </View>
      </SettingsPage>
    );
  }

  if (account === null) {
    return (
      <SettingsPage title="Account" backTo={SETTINGS_HREF}>
        <Card className="items-stretch">
          <View className="flex-row items-center gap-3.5">
            <Avatar />
            <View className="min-w-0 flex-1 gap-0.5">
              <Text variant="body" className="font-extrabold">
                Not signed in
              </Text>
              <Text variant="caption">Your data is only on this phone</Text>
            </View>
          </View>
          <Text variant="caption" className="leading-[19px]">
            Sign in with Google to share ledgers with other people and to back
            up to Google Drive. Everything else works the same without an
            account.
          </Text>
          <Button
            size="action"
            className="mt-1"
            disabled={busy !== null}
            onPress={signIn}
          >
            {busy === "signIn" ? "Signing in…" : "Sign in with Google"}
          </Button>
        </Card>
        <SettingsFootnote className="mt-1">
          Cowrie only uses your name, email and photo, and Google Drive’s
          private app folder for backups.
        </SettingsFootnote>
      </SettingsPage>
    );
  }

  return (
    <SettingsPage title="Account" backTo={SETTINGS_HREF}>
      <Card className="flex-row items-center gap-3.5">
        <Avatar photo={account.photo} />
        <View className="min-w-0 flex-1 gap-0.5">
          <Text variant="body" className="font-extrabold" numberOfLines={1}>
            {account.name ?? "Google account"}
          </Text>
          <Text variant="caption" numberOfLines={1}>
            {account.email}
          </Text>
        </View>
      </Card>

      <ListSectionLabel className="pt-2">Uses this account</ListSectionLabel>
      <Card variant="list">
        <SettingsLinkRow
          icon="backup"
          hue="amber"
          title="Backup & restore"
          subtitle={backupRowCaption(backup, new Date())}
          onPress={() => router.navigate("/settings/backup")}
        />
      </Card>

      <View className="mt-4 gap-2.5">
        <Button
          variant="neutral"
          size="action"
          disabled={busy !== null}
          onPress={() => setConfirm("signOut")}
        >
          {busy === "signOut" ? "Signing out…" : "Sign out"}
        </Button>
        <Button
          variant="destructiveSoft"
          size="action"
          disabled={busy !== null}
          onPress={() => setConfirm("delete")}
        >
          {busy === "delete" ? "Deleting…" : "Delete account"}
        </Button>
      </View>
      <SettingsFootnote className="mt-1">
        Signing out stops backups and shared ledgers on this phone. Your
        Personal ledger and goals stay here either way.
      </SettingsFootnote>

      <AlertDialog
        open={confirm === "signOut"}
        onOpenChange={(open) => !open && setConfirm(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sign out?</AlertDialogTitle>
            <AlertDialogDescription>
              Backups stop and your shared ledgers leave this phone until you
              sign in again. Your Personal ledger, goals and the backup on
              Google Drive stay.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              <Text>Cancel</Text>
            </AlertDialogCancel>
            <AlertDialogAction variant="destructive" onPress={signOut}>
              <Text>Sign out</Text>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={confirm === "delete"}
        onOpenChange={(open) => !open && setConfirm(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete your account?</AlertDialogTitle>
            <AlertDialogDescription>
              You leave every shared ledger, and ledgers you own are deleted for
              everyone in them. Your backup on Google Drive is deleted too. Your
              Personal ledger and goals stay on this phone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {plusActive ? <PlusWarning /> : null}
          <AlertDialogFooter>
            <AlertDialogCancel>
              <Text>Cancel</Text>
            </AlertDialogCancel>
            <AlertDialogAction variant="destructive" onPress={remove}>
              <Text>Delete account</Text>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SettingsPage>
  );
}

/** The account's Google photo in a 48 px circle, or a person glyph. */
function Avatar({ photo }: { photo?: string | null }) {
  if (photo) {
    return (
      <Image
        source={{ uri: photo }}
        style={{ width: 48, height: 48, borderRadius: 24 }}
      />
    );
  }
  return (
    <View className="size-12 items-center justify-center rounded-full bg-raised">
      <DynamicIcon
        {...ICONS.account}
        size={26}
        className="text-muted-foreground"
      />
    </View>
  );
}

/** Inside the Delete account dialog while Plus is active: deleting doesn't cancel it. */
function PlusWarning() {
  return (
    <View
      role="note"
      className="flex-row gap-3 rounded-2xl border-[1.5px] border-ink bg-warning-soft px-4 py-3.5"
    >
      <View className="size-8 items-center justify-center rounded-[10px] border-[1.5px] border-ink bg-card">
        <DynamicIcon {...ICONS.alert} size={18} className="text-foreground" />
      </View>
      <View className="min-w-0 flex-1 gap-0.5">
        <Text variant="body" className="font-extrabold">
          Cancel Cowrie Plus first
        </Text>
        <Text variant="caption" className="leading-[18px]">
          Deleting your account doesn’t stop the subscription. Cancel it in
          Google Play › Subscriptions.
        </Text>
      </View>
    </View>
  );
}
