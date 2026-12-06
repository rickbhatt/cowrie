import Constants from "expo-constants";
import { useRouter, type Href } from "expo-router";
import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  CYCLE_CLOSE_NOTICE_SUBTITLE,
  CYCLE_CLOSE_NOTICE_TITLE,
} from "@/components/goals/labels";
import { BackButton } from "@/components/income/income-list";
import { useTabBarHeight } from "@/components/navigation/tab-bar-metrics";
import {
  backupRowCaption,
  THEME_LABELS,
  versionLabel,
} from "@/components/settings/labels";
import {
  SettingsLinkRow,
  SettingsSwitchRow,
} from "@/components/settings/settings-parts";
import { Card } from "@/components/ui/card";
import { ListDivider, ListSectionLabel } from "@/components/ui/list-row";
import { Text } from "@/components/ui/text";
import {
  setCycleCloseNotice,
  setShakeForHelp,
  useCycleCloseNotice,
  useDarkModeEnabled,
  useDriveBackup,
  useShakeForHelp,
  useThemePreference,
} from "@/data";
import { useHelpStore } from "@/stores/help.store";
import { showSnackbar } from "@/stores/snackbar.store";

const VERSION = versionLabel(Constants.expoConfig?.version);

/**
 * Settings, pushed from the gear on Manage (the tab bar stays, Manage active): app
 * preferences rather than money setup, in three sections. Preferences: the "Cycle-end summary"
 * notification switch and the "Shake for help" switch, plus Appearance while the dark_mode flag
 * is on. Account & backup: Account (the Google sign-in, for shared ledgers and backup) and
 * Backup & restore.
 * Support: Help & tips (opens the help sheet), Feedback and About.
 */
export default function Settings() {
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  const tabBarHeight = useTabBarHeight();
  const theme = useThemePreference();
  const darkModeEnabled = useDarkModeEnabled();
  const backup = useDriveBackup();
  const showHelpList = useHelpStore((s) => s.showList);
  const cycleCloseNotice = useCycleCloseNotice();
  const shakeForHelp = useShakeForHelp();
  const saveSwitch = (save: (on: boolean) => void) => (on: boolean) => {
    try {
      save(on);
    } catch {
      showSnackbar({ message: "Couldn't save that", tone: "error" });
    }
  };
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/manage" as Href);
  };

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-3.5 px-screen"
        contentContainerStyle={{
          paddingTop: top + 4,
          paddingBottom: tabBarHeight + 28,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View className="min-h-[52px] flex-row items-center gap-3">
          <BackButton onPress={goBack} />
          <Text
            role="heading"
            className="text-[26px] leading-[32px] font-extrabold tracking-[-0.6px]"
          >
            Settings
          </Text>
        </View>

        <View className="gap-6">
          <SettingsSection title="Preferences">
            {/* Light-only while the dark_mode flag is off, so there's nothing to choose. */}
            {darkModeEnabled ? (
              <>
                <SettingsLinkRow
                  icon="appearance"
                  hue="violet"
                  title="Appearance"
                  subtitle={THEME_LABELS[theme]}
                  onPress={() => router.navigate("/settings/appearance")}
                />
                <ListDivider className="ml-[60px]" />
              </>
            ) : null}
            <SettingsSwitchRow
              icon="notifications"
              hue="pink"
              title={CYCLE_CLOSE_NOTICE_TITLE}
              subtitle={CYCLE_CLOSE_NOTICE_SUBTITLE}
              checked={cycleCloseNotice}
              onCheckedChange={saveSwitch(setCycleCloseNotice)}
            />
            <ListDivider className="ml-[60px]" />
            <SettingsSwitchRow
              icon="shake"
              hue="cyan"
              title="Shake for help"
              subtitle="Shake your phone to see help for the screen"
              checked={shakeForHelp}
              onCheckedChange={saveSwitch(setShakeForHelp)}
            />
          </SettingsSection>

          <SettingsSection title="Account & backup">
            <SettingsLinkRow
              icon="account"
              hue="blue"
              title="Account"
              subtitle={
                backup.accountEmail ?? "Sign in for shared ledgers and backup"
              }
              onPress={() => router.navigate("/settings/account")}
            />
            <ListDivider className="ml-[60px]" />
            <SettingsLinkRow
              icon="backup"
              hue="amber"
              title="Backup & restore"
              subtitle={backupRowCaption(backup, new Date())}
              onPress={() => router.navigate("/settings/backup")}
            />
          </SettingsSection>

          <SettingsSection title="Support">
            <SettingsLinkRow
              icon="help"
              hue="teal"
              title="Help & tips"
              onPress={showHelpList}
            />
            <ListDivider className="ml-[60px]" />
            <SettingsLinkRow
              icon="feedback"
              hue="purple"
              title="Feedback"
              subtitle="Tell us what's working and what isn't"
              onPress={() => router.navigate("/settings/feedback")}
            />
            <ListDivider className="ml-[60px]" />
            <SettingsLinkRow
              icon="about"
              hue="indigo"
              title="About"
              value={VERSION}
              onPress={() => router.navigate("/settings/about")}
            />
          </SettingsSection>
        </View>
      </ScrollView>
      {/* The status bar is transparent; this keeps scrolled content from showing under it. */}
      <View
        className="absolute inset-x-0 top-0 bg-background"
        style={{ height: top }}
      />
    </View>
  );
}

/** A labelled group of Settings rows: the uppercase label over one list card. */
function SettingsSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <View className="gap-2">
      <ListSectionLabel>{title}</ListSectionLabel>
      <Card variant="list">{children}</Card>
    </View>
  );
}
