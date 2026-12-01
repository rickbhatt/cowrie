import { View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import { StyledPressableScale } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { triggerHaptic } from "@/lib/haptics";
import { ICONS } from "@/theme";

/** A 44 square; the left slot stays empty for Phase 2's ledger switcher, the right one keeps the switcher centred. */
function Slot() {
  return <View className="size-11" aria-hidden />;
}

/**
 * Home's header: the cycle switcher in the middle (dates + ▾ over the days left). It is
 * pressable once it has a handler. Income is reached from its tab and the Income stat card.
 */
export function HomeHeader({
  dates,
  subtitle,
  onCyclePress,
}: {
  /** "25 Oct – 24 Nov". */
  dates: string;
  /** "9 days left". */
  subtitle: string;
  /** Opens the cycle picker. */
  onCyclePress?: () => void;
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
      <Slot />
    </View>
  );
}
