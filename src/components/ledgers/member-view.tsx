import { useRouter } from "expo-router";
import { Fragment, useState } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DynamicIcon } from "@/components/dynamic-icon";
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
import { LedgerTile } from "@/components/ui/icon-tile";
import { ListDivider, ListSectionLabel } from "@/components/ui/list-row";
import { Text } from "@/components/ui/text";
import { InviteError, leaveLedger } from "@/data";
import { triggerHaptic } from "@/lib/haptics";
import { reportError } from "@/lib/sentry";
import { showSnackbar } from "@/stores/snackbar.store";
import { ICONS } from "@/theme";
import type { CalendarDate, LedgerOverview } from "@/types";

import {
  leaveLedgerDescription,
  onlyOwnerNote,
  ownedByCaption,
  trackedRows,
} from "./labels";
import { MembersSection } from "./members-section";

/**
 * Someone else's ledger (canvas LedgerEdit, member view): what it tracks and who's in it, to
 * read, and a way to leave. Only the owner changes it.
 */
export function LedgerMemberView({
  overview,
  today,
  onLeaving,
}: {
  overview: LedgerOverview;
  today: CalendarDate;
  /** True while the ledger goes, so this screen can stay until it closes; false if it failed. */
  onLeaving: (leaving: boolean) => void;
}) {
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const [asking, setAsking] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const { ledger, members } = overview;

  const leave = async () => {
    setAsking(false);
    setLeaving(true);
    onLeaving(true);
    try {
      await leaveLedger(ledger.id);
    } catch (error) {
      setLeaving(false);
      onLeaving(false);
      if (!(error instanceof InviteError)) {
        reportError("Couldn't leave a ledger", error);
      }
      triggerHaptic("error");
      showSnackbar({
        message:
          error instanceof InviteError
            ? error.message
            : "Couldn’t leave the ledger",
        tone: "error",
      });
      return;
    }
    triggerHaptic("medium");
    if (router.canGoBack()) router.back();
    else router.replace("/ledgers");
    showSnackbar({
      message: `You left ${ledger.name}`,
      tone: "success",
      icon: "signOut",
    });
  };

  return (
    <SettingsPage
      title={ledger.name}
      backTo="/ledgers"
      className="gap-3.5"
      footer={
        <View
          className="flex-row bg-background px-screen pt-2"
          style={{ paddingBottom: bottom + 12 }}
        >
          <Button
            variant="destructiveSoft"
            size="action"
            className="flex-1"
            accessibilityLabel={`Leave ${ledger.name}`}
            disabled={leaving}
            onPress={() => setAsking(true)}
          >
            <DynamicIcon {...ICONS.signOut} size={20} />
            <Text numberOfLines={1} className="shrink">
              {leaving ? "Leaving…" : `Leave ${ledger.name}`}
            </Text>
          </Button>
        </View>
      }
    >
      <View className="flex-row items-center gap-3 rounded-card border-[1.5px] border-ink bg-card p-4">
        <LedgerTile color={ledger.color} icon={ledger.icon} size="field" />
        <View className="min-w-0 flex-1 gap-0.5">
          <Text className="text-[17px] font-extrabold" numberOfLines={1}>
            {ledger.name}
          </Text>
          <Text className="text-xs font-semibold text-muted-foreground">
            {ownedByCaption(members)}
          </Text>
        </View>
      </View>

      <View className="gap-2">
        <ListSectionLabel>What it tracks</ListSectionLabel>
        <Card variant="list">
          {trackedRows(overview, today).map(({ title, caption, value }, i) => (
            <Fragment key={title}>
              {i > 0 ? <ListDivider /> : null}
              <View
                accessible
                className="min-h-[60px] flex-row items-center gap-3 px-4 py-2.5"
              >
                <View className="min-w-0 flex-1 gap-0.5">
                  <Text className="text-[15px] font-bold">{title}</Text>
                  <Text className="text-xs leading-4 font-semibold text-muted-foreground">
                    {caption}
                  </Text>
                </View>
                <Text className="text-[15px] font-bold text-muted-foreground">
                  {value}
                </Text>
              </View>
            </Fragment>
          ))}
        </Card>
        <SettingsFootnote>{onlyOwnerNote(members)}</SettingsFootnote>
      </View>

      <MembersSection overview={overview} />

      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{`Leave ${ledger.name}?`}</AlertDialogTitle>
            <AlertDialogDescription>
              {leaveLedgerDescription(overview)}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              <Text>Cancel</Text>
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onPress={() => void leave()}
            >
              <Text>Leave</Text>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SettingsPage>
  );
}
