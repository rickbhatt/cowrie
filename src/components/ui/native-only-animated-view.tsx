import type { ComponentProps, ReactNode } from "react";
import { Platform, Pressable } from "react-native";
import Animated from "react-native-reanimated";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * From react-native-reusables: an Animated.View (or Pressable, for overlays) on native, and
 * just its children on web, where the primitives animate with CSS.
 */
export function NativeOnlyAnimatedView({
  as,
  children,
  ...props
}: ComponentProps<typeof Animated.View> & {
  as?: "View" | "Pressable";
  children?: ReactNode;
}) {
  if (Platform.OS === "web") return <>{children}</>;
  if (as === "Pressable") {
    return (
      <AnimatedPressable
        {...(props as ComponentProps<typeof AnimatedPressable>)}
      >
        {children}
      </AnimatedPressable>
    );
  }
  return <Animated.View {...props}>{children}</Animated.View>;
}
