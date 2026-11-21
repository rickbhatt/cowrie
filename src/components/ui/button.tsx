import { cva, type VariantProps } from "class-variance-authority";
import { styled } from "nativewind";
import { PressableOpacity, PressableScale } from "pressto";
import type { ComponentProps, ReactNode } from "react";

import { Text, TextClassContext } from "@/components/ui/text";
import { triggerHaptic, type HapticFeedback } from "@/lib/haptics";
import { cn } from "@/lib/utils";

// Pressto pressables don't take `className` on their own; `styled` maps it
// onto their `style` prop so NativeWind classes work on them. The default
// mapping is `{ className: "style" }`; passing it explicitly makes TypeScript
// recurse through Reanimated's prop types and fail (TS2589).
export const StyledPressableScale = styled(PressableScale);
export const StyledPressableOpacity = styled(PressableOpacity);

const buttonVariants = cva("flex-row items-center justify-center gap-2", {
  variants: {
    variant: {
      default: "bg-primary",
      destructive: "bg-destructive",
      secondary: "bg-secondary",
      outline: "border border-border bg-background",
      ghost: "bg-transparent",
      /** Canvas "Tonal": Save & add another. */
      tonal: "bg-brand-soft",
      /** Canvas "Neutral": Cancel. */
      neutral: "bg-raised",
      /** Canvas "Destructive": soft red fill, e.g. the sheet's delete button. */
      destructiveSoft: "bg-destructive-soft",
    },
    size: {
      sm: "h-9 rounded-lg px-3",
      md: "h-11 rounded-xl px-4",
      lg: "h-14 rounded-2xl px-6",
      /** Sheet action row (52, r16). */
      action: "h-[52px] rounded-button px-3",
      /** Full-width primary (56, r16). */
      xl: "h-14 rounded-button px-6",
      /** Square icon-only action, e.g. delete in Edit expense (52, r16). */
      icon: "size-[52px] rounded-button",
    },
  },
  defaultVariants: { variant: "default", size: "md" },
});

// Applied to any Text/Icon inside the button through TextClassContext.
const buttonLabelVariants = cva("font-semibold", {
  variants: {
    variant: {
      default: "text-primary-foreground",
      destructive: "text-destructive-foreground",
      secondary: "text-secondary-foreground",
      outline: "text-foreground",
      ghost: "text-foreground",
      tonal: "text-brand-strong",
      neutral: "text-foreground",
      destructiveSoft: "text-destructive",
    },
    size: {
      sm: "text-sm",
      md: "text-base",
      lg: "text-lg",
      action: "text-[15px] font-extrabold",
      xl: "text-base font-extrabold",
      icon: "size-5",
    },
  },
  compoundVariants: [
    // Solid primary labels are 16 on the canvas; the others are 15.
    { variant: "default", size: "action", className: "text-base" },
  ],
  defaultVariants: { variant: "default", size: "md" },
});

export type ButtonProps = Omit<
  ComponentProps<typeof StyledPressableScale>,
  "children"
> &
  VariantProps<typeof buttonVariants> & {
    className?: string;
    labelClassName?: string;
    /** Haptic fired on press-in. Defaults to "light"; `false` turns it off. */
    haptic?: HapticFeedback | false;
    /** A string is rendered as the button label; anything else is rendered as-is. */
    children?: ReactNode;
  };

export function Button({
  variant,
  size,
  className,
  labelClassName,
  disabled,
  haptic = "light",
  onPressIn,
  children,
  ...props
}: ButtonProps) {
  return (
    <TextClassContext.Provider
      value={cn(buttonLabelVariants({ variant, size }), labelClassName)}
    >
      <StyledPressableScale
        accessibilityRole="button"
        disabled={disabled}
        onPressIn={(options) => {
          // Fire on press-in, not press, so the tap is felt as the button sinks.
          if (haptic && !disabled) triggerHaptic(haptic);
          onPressIn?.(options);
        }}
        className={cn(
          buttonVariants({ variant, size }),
          disabled && "opacity-50",
          className,
        )}
        {...props}
      >
        {typeof children === "string" ? (
          // One line; long labels (Save & add another) shrink a little instead of wrapping.
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
            {children}
          </Text>
        ) : (
          children
        )}
      </StyledPressableScale>
    </TextClassContext.Provider>
  );
}

export { buttonLabelVariants, buttonVariants };
