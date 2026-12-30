import { View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import { StyledPressableOpacity } from "@/components/ui/button";
import { LedgerTile } from "@/components/ui/icon-tile";
import { Text } from "@/components/ui/text";
import { triggerHaptic } from "@/lib/haptics";
import { ICONS } from "@/theme";
import type { LedgerOverview } from "@/types";

import { ledgerRowCaption } from "./labels";

/** A ledger on the Ledgers screen: its tile, name ("Active" pill on the active one), caption. */
export function LedgerRow({
  overview,
  onPress,
}: {
  overview: LedgerOverview;
  onPress: () => void;
}) {
  const { ledger, isActive } = overview;
  const caption = ledgerRowCaption(overview);
  return (
    <StyledPressableOpacity
      accessibilityRole="button"
      accessibilityLabel={[ledger.name, isActive ? "Active" : null, caption]
        .filter(Boolean)
        .join(", ")}
      onPress={() => {
        triggerHaptic("light");
        onPress();
      }}
      className="min-h-[60px] flex-row items-center gap-3 px-4 py-2.5"
    >
      <LedgerTile color={ledger.color} icon={ledger.icon} size="row" />
      <View className="min-w-0 flex-1 gap-0.5">
        <View className="flex-row items-center gap-2">
          <Text className="shrink text-[15px] font-bold" numberOfLines={1}>
            {ledger.name}
          </Text>
          {isActive ? (
            <View className="rounded-full border-[1.5px] border-ink bg-brand-soft px-[7px] py-px">
              <Text className="text-[11px] font-extrabold text-brand-text">
                Active
              </Text>
            </View>
          ) : null}
        </View>
        <Text
          className="text-xs font-semibold text-muted-foreground"
          numberOfLines={2}
        >
          {caption}
        </Text>
      </View>
      <DynamicIcon
        {...ICONS.chevronRight}
        size={16}
        className="text-foreground"
      />
    </StyledPressableOpacity>
  );
}
