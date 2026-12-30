import { View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import { StyledPressableScale } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { triggerHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import { ICONS } from "@/theme";

/**
 * The cycle switcher in the Expenses and Insights headers: a 40 pill with the cycle's dates
 * and a ▾. Opens the cycle picker. Without `onPress` (a ledger without cycles) it's just the
 * dates, as on Home.
 */
export function CycleSwitcher({
  dates,
  onPress,
  className,
}: {
  /** "25 Oct – 24 Nov". */
  dates: string;
  /** Leave it out when there are no cycles to pick from. */
  onPress?: () => void;
  className?: string;
}) {
  if (!onPress) {
    return (
      <View className={cn("h-10 justify-center", className)}>
        <Text numberOfLines={1} className="text-sm font-extrabold tabular-nums">
          {dates}
        </Text>
      </View>
    );
  }
  return (
    <StyledPressableScale
      accessibilityRole="button"
      accessibilityLabel={`Switch cycle. ${dates}`}
      onPress={() => {
        triggerHaptic("light");
        onPress();
      }}
      hitSlop={{ top: 2, bottom: 2 }}
      className={cn(
        "h-10 flex-row items-center gap-1 rounded-full border-[1.5px] border-ink bg-card pr-3 pl-3.5",
        className,
      )}
    >
      {/* One line: Android otherwise breaks "30 Oct – 29 Nov" before the measured width. */}
      <Text numberOfLines={1} className="text-sm font-extrabold tabular-nums">
        {dates}
      </Text>
      <DynamicIcon {...ICONS.chevronDown} size={15} />
    </StyledPressableScale>
  );
}
