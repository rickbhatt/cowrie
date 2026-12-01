import { DynamicIcon } from "@/components/dynamic-icon";
import { HardPressable } from "@/components/ui/hard-pressable";
import { triggerHaptic } from "@/lib/haptics";
import { openAddExpense } from "@/stores/entry-sheet.store";
import { ICONS } from "@/theme";

/**
 * The raised yellow "+" in the middle of the tab bar (60, r18, 2.5 px ink outline, 4 px hard
 * shadow), overlapping the bar's top edge. Pressing slides it into its shadow; one tap
 * (medium haptic) opens the Add expense sheet, from any tab.
 */
export function AddEntryButton() {
  return (
    <HardPressable
      level="accent"
      accessibilityRole="button"
      accessibilityLabel="Add expense"
      onPress={() => {
        triggerHaptic("medium");
        openAddExpense();
      }}
      className="size-[60px] items-center justify-center rounded-[18px] border-[2.5px] border-on-accent bg-primary"
    >
      <DynamicIcon {...ICONS.add} size={32} className="text-on-accent" />
    </HardPressable>
  );
}
