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
      {/*
        One text, as wide as the header's middle, with the ▾ inline. A text sized to its own
        content came out a pixel or two narrower than it draws on Android (sub-pixel rounding),
        so the range wrapped ("30 Oct – 29" / "Nov") or lost its last word.
      */}
      <Text
        numberOfLines={1}
        className="self-stretch text-center text-base font-extrabold tabular-nums"
      >
        <Text className="text-base font-extrabold tabular-nums">{dates}</Text>{" "}
        <DynamicIcon {...ICONS.chevronDown} size={16} />
      </Text>
      <Text className="text-xs font-semibold text-muted-foreground">
        {subtitle}
      </Text>
    </>
  );
  const switcherClass =
    "mx-2 min-h-11 flex-1 items-center justify-center gap-0.5";

  const income = (
    <DynamicIcon {...ICONS.income} size={20} className="text-foreground" />
  );
  const incomeClass =
    "size-11 items-center justify-center rounded-icon-button border-[1.5px] border-ink bg-card";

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
