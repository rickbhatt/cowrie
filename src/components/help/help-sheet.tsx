import { Fragment } from "react";
import { View } from "react-native";

import { Sheet, useControlledSheet } from "@/components/ui/bottom-sheet";
import { Card } from "@/components/ui/card";
import { ListDivider, ListRow } from "@/components/ui/list-row";
import { Text } from "@/components/ui/text";
import { useHelpStore } from "@/stores/help.store";
import type { HelpScreenId } from "@/types";

import { HELP_SCREENS } from "./content";

const SCREEN_IDS = Object.keys(HELP_SCREENS) as HelpScreenId[];

function ScreenList({ onPick }: { onPick: (screen: HelpScreenId) => void }) {
  return (
    <Card variant="list" className="mb-1">
      {SCREEN_IDS.map((id, index) => (
        <Fragment key={id}>
          {index > 0 ? <ListDivider /> : null}
          <ListRow
            title={HELP_SCREENS[id].title}
            chevron
            onPress={() => onPick(id)}
          />
        </Fragment>
      ))}
    </Card>
  );
}

function Topics({ screen }: { screen: HelpScreenId }) {
  return (
    <View className="gap-4 pb-2">
      {HELP_SCREENS[screen].topics.map((topic) => (
        <View key={topic.title} className="gap-1">
          <Text role="heading" className="text-[15px] font-extrabold">
            {topic.title}
          </Text>
          <Text className="text-sm leading-5 font-semibold text-muted-foreground">
            {topic.body}
          </Text>
        </View>
      ))}
    </View>
  );
}

/**
 * The help sheet: one screen's topics, or (from Settings → Help & tips) the list of screens,
 * where picking one shows its topics and Back returns to the list. Driven by `useHelpStore`
 * and mounted once by the root layout.
 */
export function HelpSheet() {
  const isOpen = useHelpStore((s) => s.open);
  const screen = useHelpStore((s) => s.screen);
  const fromList = useHelpStore((s) => s.fromList);
  const pick = useHelpStore((s) => s.pick);
  const back = useHelpStore((s) => s.back);
  const hide = useHelpStore((s) => s.hide);
  const sheet = useControlledSheet(isOpen, hide);

  return (
    <Sheet
      {...sheet}
      title={screen ? HELP_SCREENS[screen].title : "Help & tips"}
      subtitle={screen ? "Help & tips" : "Pick a screen"}
      onBack={screen && fromList ? back : undefined}
      // Each step starts at its top, not where the last one was scrolled to.
      scrollKey={screen ?? "list"}
    >
      {screen ? <Topics screen={screen} /> : <ScreenList onPick={pick} />}
    </Sheet>
  );
}
