import Constants from "expo-constants";
import { View } from "react-native";

import { versionLabel } from "@/components/settings/labels";
import { SettingsPage } from "@/components/settings/settings-parts";
import { Card } from "@/components/ui/card";
import { IconTile } from "@/components/ui/icon-tile";
import { ListDivider, ListRow } from "@/components/ui/list-row";
import { Text } from "@/components/ui/text";
import { ICONS } from "@/theme";

const VERSION = versionLabel(Constants.expoConfig?.version);

/** Settings → About: what the app is, its version, and where the data lives. */
export default function AboutSettings() {
  return (
    <SettingsPage title="About">
      <View className="items-center gap-2 py-4">
        <IconTile
          glyph={ICONS.income}
          size="lg"
          className="bg-brand-soft"
          iconClassName="text-brand"
        />
        <Text variant="section" className="mt-1 text-xl">
          WalletTrace
        </Text>
        <Text className="text-center text-[15px] leading-[22px] text-muted-foreground">
          Track your expenses against your income, one cycle at a time.
        </Text>
      </View>
      <Card variant="list" className="overflow-hidden py-0">
        <ListRow title="Version" value={VERSION} />
        <ListDivider />
        <ListRow title="Your data" value="Stored on this device" />
      </Card>
    </SettingsPage>
  );
}
