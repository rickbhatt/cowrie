import Constants from "expo-constants";
import { Image } from "expo-image";
import { View } from "react-native";

import { versionLabel } from "@/components/settings/labels";
import {
  SETTINGS_HREF,
  SettingsPage,
} from "@/components/settings/settings-parts";
import { Card } from "@/components/ui/card";
import { ListDivider, ListRow } from "@/components/ui/list-row";
import { Text } from "@/components/ui/text";
import { openStoreListing } from "@/lib/store-review";
import { showSnackbar } from "@/stores/snackbar.store";

const VERSION = versionLabel(Constants.expoConfig?.version);

/** Opens the Play listing; says so when no store or browser can open it. */
function rate() {
  openStoreListing().catch(() =>
    showSnackbar({ message: "Couldn't open Google Play", tone: "error" }),
  );
}

/**
 * Settings → About: what the app is, its version, where the data lives, and Rate Cowrie
 * (opens the Play listing; a button may not ask for Play's review sheet).
 */
export default function AboutSettings() {
  return (
    <SettingsPage title="About" backTo={SETTINGS_HREF}>
      <View className="items-center gap-2 py-4">
        <Image
          source={require("@/assets/images/cowrie_logo.png")}
          style={{ width: 72, height: 72 }}
          contentFit="contain"
          accessibilityLabel="Cowrie logo"
        />
        <Text variant="section" className="mt-1 text-xl">
          Cowrie
        </Text>
        <Text className="text-center text-[15px] leading-[22px] text-muted-foreground">
          Track your expenses against your income, one cycle at a time.
        </Text>
      </View>
      <Card variant="list" className="overflow-hidden py-0">
        <ListRow title="Version" value={VERSION} />
        <ListDivider />
        <ListRow title="Your data" value="Stored on this device" />
        <ListDivider />
        <ListRow title="Rate Cowrie" chevron onPress={rate} />
      </Card>
    </SettingsPage>
  );
}
