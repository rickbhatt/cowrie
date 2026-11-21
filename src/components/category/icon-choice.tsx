import { Pressable, type StyleProp, type ViewStyle } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import type { CategoryIcon } from "@/domain/entries";
import { cn } from "@/lib/utils";
import { categoryIcon, useCategoryColor } from "@/theme";
import type { CategoryColor } from "@/theme/categories";

import { swatchLabel } from "./manage-labels";

/**
 * One icon to pick for a category (r13): raised when not picked; the hue's tint with a 2 px
 * ring in it when picked. Sized by the caller (`className`/`style`): the Manage categories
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
  const { fg, soft } = useCategoryColor(color);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={swatchLabel(icon)}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      className={cn(
        "items-center justify-center rounded-tile active:opacity-70",
        !selected && "bg-raised",
        className,
      )}
      style={[
        style,
        selected
          ? { backgroundColor: soft, borderColor: fg, borderWidth: 2 }
          : null,
      ]}
    >
      <DynamicIcon
        {...categoryIcon(icon)}
        size={20}
        color={selected ? fg : undefined}
        className={selected ? undefined : "text-muted-foreground"}
      />
    </Pressable>
  );
}
