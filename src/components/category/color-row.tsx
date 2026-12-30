import { useState } from "react";
import { Pressable, View, type Insets } from "react-native";

import { CATEGORY_COLOR_KEYS, useCategoryColor } from "@/theme";
import type { CategoryColor } from "@/types";

import { swatchLabel } from "./manage-labels";
import { SWATCH_MAX, swatchLayout } from "./swatch-layout";

/** A colour dot; the picked one gets a 2 px ink ring 5 px outside it. */
function ColorChoice({
  color,
  selected,
  size,
  hitSlop,
  onPress,
}: {
  color: CategoryColor;
  selected: boolean;
  size: number;
  hitSlop: Insets;
  onPress: () => void;
}) {
  const { solid } = useCategoryColor(color);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={swatchLabel(color)}
      accessibilityState={{ checked: selected }}
      hitSlop={hitSlop}
      onPress={onPress}
      className="rounded-full active:opacity-70"
      style={{ backgroundColor: solid, width: size, height: size }}
    >
      {selected ? (
        <View
          pointerEvents="none"
          className="absolute -inset-[5px] rounded-full border-2 border-ink"
        />
      ) : null}
    </Pressable>
  );
}

/**
 * The nine hues in one row, for a category, a goal or a ledger. The dots shrink to fit narrow
 * screens (see `swatchLayout`).
 */
export function ColorRow({
  value,
  onChange,
  maxSize = SWATCH_MAX,
}: {
  value: CategoryColor;
  onChange: (color: CategoryColor) => void;
  /** The dot's size where it fits: 32 for categories, 30 for goals and ledgers. */
  maxSize?: number;
}) {
  // Until the row is measured, assume it's wide enough for the canvas's dots.
  const [rowWidth, setRowWidth] = useState(350);
  const swatches = swatchLayout(rowWidth, CATEGORY_COLOR_KEYS.length);
  return (
    <View
      className="flex-row justify-between p-[5px]"
      onLayout={(e) => setRowWidth(e.nativeEvent.layout.width)}
    >
      {CATEGORY_COLOR_KEYS.map((color) => (
        <ColorChoice
          key={color}
          color={color}
          selected={color === value}
          size={Math.min(maxSize, swatches.size)}
          hitSlop={swatches.hitSlop}
          onPress={() => onChange(color)}
        />
      ))}
    </View>
  );
}
