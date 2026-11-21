import { useState } from "react";
import { View } from "react-native";
import { ScrollView } from "react-native-gesture-handler";

import type { CategoryIcon } from "@/domain/entries";
import { triggerHaptic } from "@/lib/haptics";
import type { CategoryColor } from "@/theme/categories";

import { IconChoice } from "./icon-choice";
import { quickCategoryIconChoices } from "./manage-labels";

/** Space between icons. */
const GAP = 8;
/** Smallest icon square: the touch-target minimum. */
const MIN_SIZE = 44;
/** How many icons fit across: the half shows the row carries on. */
const VISIBLE = 6.5;

/**
 * One line of icons for a new category (Add expense → New category), scrolling sideways,
 * drawn in the colour the category will get. Taps keep the keyboard up (the name field stays
 * focused). The last visible icon is cut in half, so the row reads as scrollable.
 *
 * gesture-handler's ScrollView: React Native's loses the swipe to the sheet's pan.
 */
export function IconRow({
  value,
  color,
  onChange,
}: {
  value: CategoryIcon;
  color: CategoryColor;
  onChange: (icon: CategoryIcon) => void;
}) {
  const [width, setWidth] = useState(0);
  const size =
    width > 0
      ? Math.max(MIN_SIZE, (width - GAP * Math.floor(VISIBLE)) / VISIBLE)
      : MIN_SIZE;

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel="Icon"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
        contentContainerStyle={{ gap: GAP }}
      >
        {quickCategoryIconChoices().map((icon) => (
          <IconChoice
            key={icon}
            icon={icon}
            color={color}
            selected={icon === value}
            onPress={() => {
              triggerHaptic("selection");
              onChange(icon);
            }}
            style={{ width: size, height: size }}
          />
        ))}
      </ScrollView>
    </View>
  );
}
