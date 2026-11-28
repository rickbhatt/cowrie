import {
  AntDesign,
  Entypo,
  Feather,
  FontAwesome6,
  Foundation,
  Ionicons,
  MaterialCommunityIcons,
  MaterialIcons,
  Octicons,
} from "@expo/vector-icons";
import { styled } from "nativewind";
import { useContext, type ComponentType } from "react";
import type { ColorValue } from "react-native";

import { TextClassContext } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import type { DynamicIconProps } from "@/types";

export const ICON_FAMILIES = {
  MaterialCommunityIcons,
  Ionicons,
  FontAwesome6,
  AntDesign,
  Entypo,
  MaterialIcons,
  Feather,
  Foundation,
  Octicons,
};

type AnyIcon = ComponentType<{
  name: string;
  size: number;
  color?: ColorValue;
}>;

function Glyph({
  family,
  name,
  size = 24,
  color,
}: Omit<DynamicIconProps, "className">) {
  // The props union already ties `name` to `family`; widen for the lookup.
  const Icon = ICON_FAMILIES[family] as AnyIcon;
  return <Icon name={name} size={size} color={color} />;
}

// Vector icons take `color` and `size` props, not a style, so map the text
// colour and width resolved from `className` onto those props.
const StyledGlyph = styled(Glyph, {
  className: {
    target: false,
    nativeStyleMapping: {
      color: "color",
      width: "size",
    },
  },
});

/**
 * Renders an @expo/vector-icons glyph from any of the bundled families.
 * Inside a reusables component (e.g. Button) it picks up the surrounding
 * text classes, so the icon matches the label colour.
 *
 * @example
 * <DynamicIcon family="Ionicons" name="add" className="text-destructive size-4" />
 */
export const DynamicIcon = ({ className, ...props }: DynamicIconProps) => {
  const textClass = useContext(TextClassContext);
  return (
    <StyledGlyph
      className={cn("text-foreground", textClass, className)}
      {...props}
    />
  );
};
