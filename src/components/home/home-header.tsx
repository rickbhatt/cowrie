import { View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import { StyledPressableScale } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { triggerHaptic } from "@/lib/haptics";
import { ICONS } from "@/theme";

/** A 44 square; the header's left slot stays empty for Phase 2's ledger switcher. */
function Slot() {
  return <View className="size-11" aria-hidden />;
}

/**
 * Home's header: the cycle switcher in the middle (dates + ▾ over the days left) and the
 * Income button on the right. Each is pressable once it has a handler.
 */
export function HomeHeader({
  dates,
  subtitle,
  showIncomeButton,
  onCyclePress,
  onIncomePress,
}: {
  /** "25 Oct – 24 Nov". */
  dates: string;
  /** "9 days left". */
  subtitle: string;
  showIncomeButton: boolean;
  /** Opens the cycle picker. */
  onCyclePress?: () => void;
  /** Opens the Income list. */
  onIncomePress?: () => void;
}) {
  const switcher = (
    <>
      <View className="flex-row items-center gap-1">
        <Text className="text-base font-extrabold tabular-nums">{dates}</Text>
        <DynamicIcon {...ICONS.chevronDown} size={16} />
      </View>
      <Text className="text-xs font-semibold text-muted-foreground">
        {subtitle}
      </Text>
    </>
  );
  const switcherClass = "min-h-11 items-center justify-center gap-0.5";

  const income = (
    <DynamicIcon {...ICONS.income} size={20} className="text-foreground" />
  );
  const incomeClass =
    "size-11 items-center justify-center rounded-icon-button border border-border bg-card";

  return (
    <View className="h-[52px] flex-row items-center justify-between">
      <Slot />
      {onCyclePress ? (
        <StyledPressableScale
          accessibilityRole="button"
          accessibilityLabel={`Switch cycle. ${dates}, ${subtitle}`}
          onPress={() => {
            triggerHaptic("light");
            onCyclePress();
          }}
          className={switcherClass}
        >
          {switcher}
        </StyledPressableScale>
      ) : (
        <View
          accessible
          accessibilityLabel={`${dates}, ${subtitle}`}
          className={switcherClass}
        >
          {switcher}
        </View>
      )}
      {!showIncomeButton ? (
        <Slot />
      ) : onIncomePress ? (
        <StyledPressableScale
          accessibilityRole="button"
          accessibilityLabel="Income"
          onPress={() => {
            triggerHaptic("light");
            onIncomePress();
          }}
          className={incomeClass}
        >
          {income}
        </StyledPressableScale>
      ) : (
        <View accessible accessibilityLabel="Income" className={incomeClass}>
          {income}
        </View>
      )}
    </View>
  );
}
