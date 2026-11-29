import { View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import { StyledPressableScale } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { triggerHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import { ICONS } from "@/theme";

/**
 * A standalone date chip (Cycle end date sheet, First launch "Starts on / Ends on"): 44, card
 * fill, 1.5 px ink outline, a 32 brand-soft calendar tile. Opens the date picker.
 */
export function DateButton({
  label,
  onPress,
  className,
}: {
  label: string;
  onPress: () => void;
  className?: string;
}) {
  return (
    <StyledPressableScale
      accessibilityRole="button"
      accessibilityLabel={`Date: ${label}`}
      onPress={() => {
        triggerHaptic("selection");
        onPress();
      }}
      hitSlop={{ top: 4, bottom: 4 }}
      className={cn(
        "h-11 shrink-0 flex-row items-center gap-2 rounded-chip border-[1.5px] border-ink bg-card pr-3.5 pl-1.5",
        className,
      )}
    >
      <View className="size-8 items-center justify-center rounded-[9px] border-[1.5px] border-ink bg-brand-soft">
        <DynamicIcon {...ICONS.calendar} size={17} className="text-brand-text" />
      </View>
      <Text className="text-[15px] font-extrabold">{label}</Text>
    </StyledPressableScale>
  );
}
