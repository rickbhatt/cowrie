import { styled } from "nativewind";
import { PressableOpacity, PressableScale } from "pressto";
import type { ComponentProps, ReactNode } from "react";
import { Text } from "react-native";

import { triggerHaptic, type HapticFeedback } from "@/lib/haptics";

// Pressto pressables don't take `className` on their own; `styled` maps it
// onto their `style` prop so NativeWind classes work on them. The default
// mapping is `{ className: "style" }`; passing it explicitly makes TypeScript
// recurse through Reanimated's prop types and fail (TS2589).
export const StyledPressableScale = styled(PressableScale);
export const StyledPressableOpacity = styled(PressableOpacity);

type ButtonVariant = "default" | "secondary" | "outline" | "ghost";
type ButtonSize = "sm" | "md" | "lg";

const containerVariants: Record<ButtonVariant, string> = {
  default: "bg-neutral-900 dark:bg-neutral-50",
  secondary: "bg-neutral-200 dark:bg-neutral-800",
  outline: "border border-neutral-300 bg-transparent dark:border-neutral-700",
  ghost: "bg-transparent",
};

const labelVariants: Record<ButtonVariant, string> = {
  default: "text-white dark:text-neutral-900",
  secondary: "text-neutral-900 dark:text-neutral-50",
  outline: "text-neutral-900 dark:text-neutral-50",
  ghost: "text-neutral-900 dark:text-neutral-50",
};

const containerSizes: Record<ButtonSize, string> = {
  sm: "h-9 px-3 rounded-lg",
  md: "h-11 px-4 rounded-xl",
  lg: "h-14 px-6 rounded-2xl",
};

const labelSizes: Record<ButtonSize, string> = {
  sm: "text-sm",
  md: "text-base",
  lg: "text-lg",
};

export type ButtonProps = Omit<
  ComponentProps<typeof StyledPressableScale>,
  "children"
> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  labelClassName?: string;
  /** Haptic fired on press-in. Defaults to "light"; `false` turns it off. */
  haptic?: HapticFeedback | false;
  /** A string is rendered as the button label; anything else is rendered as-is. */
  children?: ReactNode;
};

export function Button({
  variant = "default",
  size = "md",
  className,
  labelClassName,
  disabled,
  haptic = "light",
  onPressIn,
  children,
  ...props
}: ButtonProps) {
  return (
    <StyledPressableScale
      accessibilityRole="button"
      disabled={disabled}
      onPressIn={(options) => {
        // Fire on press-in, not press, so the tap is felt as the button sinks.
        if (haptic && !disabled) triggerHaptic(haptic);
        onPressIn?.(options);
      }}
      className={[
        "flex-row items-center justify-center gap-2",
        containerVariants[variant],
        containerSizes[size],
        disabled && "opacity-50",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      {typeof children === "string" ? (
        <Text
          className={[
            "font-semibold",
            labelVariants[variant],
            labelSizes[size],
            labelClassName,
          ]
            .filter(Boolean)
            .join(" ")}
        >
          {children}
        </Text>
      ) : (
        children
      )}
    </StyledPressableScale>
  );
}
