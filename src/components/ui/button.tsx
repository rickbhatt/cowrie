import { cva } from "class-variance-authority";
import { styled } from "nativewind";
import { PressableOpacity, PressableScale } from "pressto";

import { HardPressable } from "@/components/ui/hard-pressable";
import { Text, TextClassContext } from "@/components/ui/text";
import { triggerHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import type { ButtonProps, HardShadowLevel } from "@/types";

// Pressto pressables don't take `className` on their own; `styled` maps it
// onto their `style` prop so NativeWind classes work on them. The default
// mapping is `{ className: "style" }`; passing it explicitly makes TypeScript
// recurse through Reanimated's prop types and fail (TS2589).
export const StyledPressableScale = styled(PressableScale);
export const StyledPressableOpacity = styled(PressableOpacity);

type Variant = NonNullable<ButtonProps["variant"]>;

/**
 * NB buttons. Yellow (`default`) is the hero level: 2.5 px ink outline and a 4 px hard shadow.
 * The others are the bold level: 2 px ink outline and a 3 px hard shadow. `outline` and
 * `ghost` are calm (no shadow, scale press).
 *
 * The button levels (Home restyle): primary = `default`, primary on a yellow surface =
 * `primaryOnAccent` (lilac; yellow never sits on yellow), secondary = `lilac`, tertiary =
 * `tertiary`, destructive = `destructiveSoft`, and the shared disabled look.
 */
const buttonVariants = cva("flex-row items-center justify-center gap-2", {
  variants: {
    variant: {
      default: "border-[2.5px] border-on-accent bg-primary",
      /** Primary on the yellow hero card: lilac, same outline and shadow as `default`. */
      primaryOnAccent: "border-[2.5px] border-on-accent bg-primary-on-accent",
      /** Secondary level: lilac, 2 px ink outline. */
      lilac: "border-2 border-ink bg-lilac",
      /** Tertiary level: card fill, 1.5 px ink outline, 2 px shadow. */
      tertiary: "border-[1.5px] border-ink bg-card",
      /** Solid red: a dialog's Delete. */
      destructive: "border-2 border-ink bg-destructive",
      /** Secondary: card fill, ink outline. */
      secondary: "border-2 border-ink bg-card",
      outline: "border-[1.5px] border-ink bg-card",
      ghost: "bg-transparent",
      /** Save & add another: a secondary button. */
      tonal: "border-2 border-ink bg-card",
      /** Cancel: a secondary button. */
      neutral: "border-2 border-ink bg-card",
      /** Soft red fill, e.g. the sheet's delete button. */
      destructiveSoft: "border-2 border-ink bg-destructive-soft",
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
      /** Inside the hero card (48, r16). */
      hero: "h-12 rounded-button px-4",
      /** Small inline action, e.g. Set budget (r10, 7×12). */
      pill: "rounded-[10px] px-3 py-[7px]",
    },
  },
  defaultVariants: { variant: "default", size: "md" },
});

// Applied to any Text/Icon inside the button through TextClassContext.
const buttonLabelVariants = cva("font-semibold", {
  variants: {
    variant: {
      default: "text-on-accent",
      primaryOnAccent: "text-on-accent",
      lilac: "text-foreground",
      tertiary: "text-foreground",
      destructive: "text-destructive-foreground",
      secondary: "text-foreground",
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
      action: "text-base font-extrabold",
      xl: "text-base font-extrabold",
      icon: "size-5",
      hero: "text-[15px] font-extrabold",
      pill: "text-[13px] font-extrabold",
    },
  },
  defaultVariants: { variant: "default", size: "md" },
});

/** The hard-shadow level of each variant; calm ones have none. */
const LEVELS: Record<Variant, HardShadowLevel | null> = {
  default: "accent",
  primaryOnAccent: "accent",
  lilac: "bold",
  tertiary: "subtle",
  destructive: "bold",
  secondary: "bold",
  outline: null,
  ghost: null,
  tonal: "bold",
  neutral: "bold",
  destructiveSoft: "bold",
};

/** Every disabled button looks the same: muted fill and label, faint outline, no shadow. */
function disabledClasses(variant: Variant) {
  if (variant === "ghost") return "opacity-50";
  return cn(
    "border-2 border-disabled-border",
    variant === "tonal" || variant === "lilac"
      ? "bg-tonal-disabled"
      : "bg-disabled",
  );
}

export function Button({
  variant,
  size,
  className,
  labelClassName,
  disabled,
  haptic = "light",
  onPress,
  children,
  ...props
}: ButtonProps) {
  const v: Variant = variant ?? "default";
  const level = LEVELS[v];
  const classes = cn(
    buttonVariants({ variant, size }),
    disabled && disabledClasses(v),
    className,
  );
  const label = (
    <>
      {typeof children === "string" ? (
        // One line; long labels (Save & add another) shrink a little instead of wrapping.
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
          {children}
        </Text>
      ) : (
        children
      )}
    </>
  );
  const handlePress: ButtonProps["onPress"] = (options) => {
    if (haptic && !disabled) triggerHaptic(haptic);
    onPress?.(options);
  };

  return (
    <TextClassContext.Provider
      value={cn(
        buttonLabelVariants({ variant, size }),
        disabled && v !== "ghost" && "text-disabled-foreground",
        labelClassName,
      )}
    >
      {level ? (
        <HardPressable
          level={level}
          accessibilityRole="button"
          accessibilityState={{ disabled: Boolean(disabled) }}
          disabled={disabled}
          onPress={handlePress}
          className={classes}
          {...props}
        >
          {label}
        </HardPressable>
      ) : (
        <StyledPressableScale
          accessibilityRole="button"
          accessibilityState={{ disabled: Boolean(disabled) }}
          disabled={disabled}
          onPress={handlePress}
          className={classes}
          {...props}
        >
          {label}
        </StyledPressableScale>
      )}
    </TextClassContext.Provider>
  );
}

export { buttonLabelVariants, buttonVariants };
