import { useRouter } from "expo-router";
import { View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import { Sheet, useControlledSheet } from "@/components/ui/bottom-sheet";
import {
  StyledPressableOpacity,
  StyledPressableScale,
} from "@/components/ui/button";
import { IconTile, LedgerTile } from "@/components/ui/icon-tile";
import { RadioMark } from "@/components/ui/radio-mark";
import { Text } from "@/components/ui/text";
import { setActiveLedger, useToday } from "@/data";
import { triggerHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import { resetTabs } from "@/stores/reset-tabs";
import { ICONS } from "@/theme";
import type { LedgerOverview } from "@/types";

import { ledgerSwitchCaption } from "./labels";

function LedgerChoice({
  overview,
  onPress,
}: {
  overview: LedgerOverview;
  onPress: () => void;
}) {
  const { ledger, isActive } = overview;
  const caption = ledgerSwitchCaption(overview);
  return (
    <StyledPressableScale
      accessibilityRole="radio"
      accessibilityState={{ checked: isActive }}
      accessibilityLabel={`${ledger.name}. ${caption}`}
      onPress={onPress}
      className={cn(
        // Every row keeps the outline (transparent when not selected) so nothing shifts.
        "min-h-[60px] flex-row items-center gap-3 rounded-[14px] border-[1.5px] px-3 py-2.5",
        isActive ? "border-ink bg-brand-soft" : "border-transparent",
      )}
    >
      <LedgerTile color={ledger.color} icon={ledger.icon} />
      <View className="min-w-0 flex-1 gap-[3px]">
        <Text className="text-[15px] font-extrabold" numberOfLines={1}>
          {ledger.name}
        </Text>
        <Text
          className={cn(
            "text-xs text-muted-foreground tabular-nums",
            isActive ? "font-bold" : "font-semibold",
          )}
          numberOfLines={1}
        >
          {caption}
        </Text>
      </View>
      <RadioMark checked={isActive} />
    </StyledPressableScale>
  );
}

/**
 * The ledger switcher (canvas LedgerSheet), opened from Home's ledger pill: tap a ledger to
 * show it on every tab. Ended ledgers sit under their own label. It only switches; adding and
 * editing are behind "Manage ledgers".
 */
export function LedgerSwitcherSheet({
  open,
  onClose,
  ledgers,
}: {
  open: boolean;
  onClose: () => void;
  /** From `useLedgers`: ended ledgers last. */
  ledgers: LedgerOverview[];
}) {
  const router = useRouter();
  const today = useToday();
  const sheet = useControlledSheet(open, onClose);

  const pick = ({ ledger, isActive }: LedgerOverview) => {
    triggerHaptic("selection");
    if (!isActive) {
      resetTabs();
      setActiveLedger(ledger.id, today);
    }
    onClose();
  };
  const row = (overview: LedgerOverview) => (
    <LedgerChoice
      key={overview.ledger.id}
      overview={overview}
      onPress={() => pick(overview)}
    />
  );
  const ended = ledgers.filter((l) => l.hasEnded);

  return (
    <Sheet
      {...sheet}
      title="Switch ledger"
      subtitle="Every tab shows the ledger you pick"
      actions={
        <StyledPressableOpacity
          accessibilityRole="button"
          accessibilityLabel="Manage ledgers"
          onPress={() => {
            triggerHaptic("light");
            onClose();
            router.navigate("/ledgers");
          }}
          className="-mx-1 mt-1 min-h-[52px] flex-row items-center gap-3 rounded-[14px] border-[1.5px] border-ink bg-card px-3"
        >
          <IconTile
            glyph={ICONS.ledgers}
            size="sm"
            className="border-[1.5px] border-ink bg-raised"
          />
          <Text className="flex-1 text-[15px] font-extrabold">
            Manage ledgers
          </Text>
          <DynamicIcon {...ICONS.chevronRight} size={16} />
        </StyledPressableOpacity>
      }
    >
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Ledgers"
        className="-mx-1 gap-1.5"
      >
        {ledgers.filter((l) => !l.hasEnded).map(row)}
        {ended.length > 0 ? (
          <Text className="px-1 pt-2 text-xs font-extrabold tracking-[0.5px] text-muted-foreground uppercase">
            Ended
          </Text>
        ) : null}
        {ended.map(row)}
      </View>
    </Sheet>
  );
}
