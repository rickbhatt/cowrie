import { View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import { StyledPressableScale } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { triggerHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import { ICONS } from "@/theme";
import type { Ledger } from "@/types";

import { LedgerPill } from "./ledger-pill";

/** An empty 44 square on each side of the centred dates. */
function Slot() {
  return <View className="size-11" aria-hidden />;
}

/**
 * Home's header: the cycle's dates over the days left, a cycle switcher (with a ▾) when it
 * has a handler. With one ledger they sit in the middle; with more, the ledger pill is on the
 * left and they move to the right edge. Income is reached from the Income stat card.
 */
export function HomeHeader({
  dates,
  subtitle,
  onCyclePress,
  ledger,
  onLedgerPress,
}: {
  /** "25 Oct – 24 Nov". */
  dates: string;
  /** "9 days left"; empty for no second line. */
  subtitle: string;
  /** Opens the cycle picker. Leave it out for a ledger without cycles. */
  onCyclePress?: () => void;
  /** The ledger on screen, for the pill. Null hides it (there's only one ledger). */
  ledger?: Pick<Ledger, "name" | "icon" | "color"> | null;
  /** Opens the ledger switcher. */
  onLedgerPress?: () => void;
}) {
  const hasPill = Boolean(ledger && onLedgerPress);
  const label = subtitle ? `${dates}, ${subtitle}` : dates;
  const switcher = (
    <>
      {/*
        One text, as wide as the header's middle, with the ▾ inline. A text sized to its own
        content came out a pixel or two narrower than it draws on Android (sub-pixel rounding),
        so the range wrapped ("30 Oct – 29" / "Nov") or lost its last word.
      */}
      <Text
        numberOfLines={1}
        className={cn(
          "self-stretch text-base font-extrabold tabular-nums",
          hasPill ? "text-right" : "text-center",
        )}
      >
        <Text className="text-base font-extrabold tabular-nums">{dates}</Text>
        {onCyclePress ? (
          <>
            {" "}
            <DynamicIcon {...ICONS.chevronDown} size={16} />
          </>
        ) : null}
      </Text>
      {subtitle ? (
        <Text className="text-xs font-semibold text-muted-foreground">
          {subtitle}
        </Text>
      ) : null}
    </>
  );
  const switcherClass = cn(
    "min-h-11 justify-center gap-0.5",
    // Beside the pill the dates keep their width and a long ledger name is cut instead.
    hasPill ? "ml-2 shrink-0 grow items-end" : "mx-2 flex-1 items-center",
  );

  return (
    <View className="h-[52px] flex-row items-center justify-between">
      {ledger && onLedgerPress ? (
        <LedgerPill ledger={ledger} onPress={onLedgerPress} />
      ) : (
        <Slot />
      )}
      {onCyclePress ? (
        <StyledPressableScale
          accessibilityRole="button"
          accessibilityLabel={`Switch cycle. ${label}`}
          onPress={() => {
            triggerHaptic("light");
            onCyclePress();
          }}
          className={switcherClass}
        >
          {switcher}
        </StyledPressableScale>
      ) : (
        <View accessible accessibilityLabel={label} className={switcherClass}>
          {switcher}
        </View>
      )}
      {hasPill ? null : <Slot />}
    </View>
  );
}
