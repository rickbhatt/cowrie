import { DynamicIcon } from "@/components/dynamic-icon";
import { HardPressable } from "@/components/ui/hard-pressable";
import { LedgerTile } from "@/components/ui/icon-tile";
import { Text } from "@/components/ui/text";
import { triggerHaptic } from "@/lib/haptics";
import { ICONS } from "@/theme";
import type { Ledger } from "@/types";

/** The ledger on screen, on the left of Home's header. Opens the ledger switcher. */
export function LedgerPill({
  ledger,
  onPress,
}: {
  ledger: Pick<Ledger, "name" | "icon" | "color">;
  onPress: () => void;
}) {
  return (
    <HardPressable
      level="subtle"
      accessibilityRole="button"
      accessibilityLabel={`Ledger: ${ledger.name}. Switch ledger`}
      onPress={() => {
        triggerHaptic("light");
        onPress();
      }}
      className="h-11 min-w-0 shrink flex-row items-center gap-2 rounded-[14px] border-[1.5px] border-ink bg-card pr-2.5 pl-1.5"
    >
      <LedgerTile color={ledger.color} icon={ledger.icon} size="pill" />
      <Text numberOfLines={1} className="shrink text-[15px] font-extrabold">
        {ledger.name}
      </Text>
      <DynamicIcon {...ICONS.chevronDown} size={14} />
    </HardPressable>
  );
}
