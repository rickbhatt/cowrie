import { Pressable, type StyleProp, type ViewStyle } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import { cn } from "@/lib/utils";
import { categoryIcon, useCategoryColor } from "@/theme";
import type { CategoryColor, CategoryIcon } from "@/types";

import { swatchLabel } from "./manage-labels";

/**
 * One icon to pick for a category (r13): raised when not picked; the hue's pastel with a
 * 1.5 px ring and glyph in its solid tone when picked (NB "New category"). Sized by the caller (`className`/`style`): the Manage categories
 * grid stretches it to its column, the New category row gives it a fixed square.
 */
export function IconChoice({
  icon,
  color,
  selected,
  onPress,
  className,
  style,
}: {
  icon: CategoryIcon;
  color: CategoryColor;
  selected: boolean;
  onPress: () => void;
  className?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { solid, pastel } = useCategoryColor(color);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={swatchLabel(icon)}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      className={cn(
        "items-center justify-center rounded-icon-button border-[1.5px] active:opacity-70",
        !selected && "border-transparent bg-raised",
        className,
      )}
      style={[
        style,
        selected
          ? { backgroundColor: pastel, borderColor: solid }
          : null,
      ]}
    >
      <DynamicIcon
        {...categoryIcon(icon)}
        size={20}
        color={selected ? solid : undefined}
        className={selected ? undefined : "text-foreground"}
      />
    </Pressable>
  );
}
