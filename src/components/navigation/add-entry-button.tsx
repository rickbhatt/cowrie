import { styled } from "nativewind";
import { createAnimatedPressable } from "pressto";

import { DynamicIcon } from "@/components/dynamic-icon";
import { triggerHaptic } from "@/lib/haptics";
import { openAddExpense } from "@/stores/entry-sheet.store";
import { ICONS, useThemeColors } from "@/theme";

/** Canvas: the centre Add button scales to 0.92 while pressed. */
const PRESSED_SCALE = 0.92;

const ScalePressable = styled(
  createAnimatedPressable((progress) => {
    "worklet";
    return { transform: [{ scale: 1 - (1 - PRESSED_SCALE) * progress }] };
  }),
);

/**
 * The raised accent "+" in the middle of the tab bar (56, r18, glow and a 5 px ring in the
 * screen background). One tap (medium haptic) opens the Add expense sheet, from any tab.
 */
export function AddEntryButton() {
  const colors = useThemeColors();
  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityLabel="Add expense"
      onPress={() => {
        triggerHaptic("medium");
        openAddExpense();
      }}
      className="size-14 items-center justify-center rounded-stat bg-primary"
      style={{
        boxShadow: `0 12px 24px -8px ${colors.fabGlow}, 0 0 0 5px ${colors.background}`,
      }}
    >
      <DynamicIcon
        {...ICONS.add}
        size={30}
        className="text-primary-foreground"
      />
    </ScalePressable>
  );
}
