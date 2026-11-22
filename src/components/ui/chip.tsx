import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentRef, ReactNode, Ref } from "react";
import { Pressable, View, type LayoutChangeEvent } from "react-native";
import { ScrollView } from "react-native-gesture-handler";

import { DynamicIcon } from "@/components/dynamic-icon";
import { StyledPressableScale } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { triggerHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import {
  categoryIcon,
  ICONS,
  useCategoryColor,
  useColorScheme,
  useThemeColors,
} from "@/theme";

/**
 * Filter chip (Expenses filters): a 36 pill. Idle = card with a border and a ▾; active =
 * solid brand with a ✕. Pressing the chip opens its picker; with `onClear` the ✕ is its own
 * button that clears the filter.
 */
export function FilterChip({
  label,
  active = false,
  onPress,
  onClear,
  accessibilityLabel,
  className,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  /** Clears the filter from the active chip's ✕. */
  onClear?: () => void;
  /** Defaults to the label. */
  accessibilityLabel?: string;
  className?: string;
}) {
  const fg = active ? "text-primary-foreground" : "text-foreground";
  const chip = (
    <StyledPressableScale
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      hitSlop={{ top: 4, bottom: 4 }}
      className={cn(
        "h-9 flex-row items-center gap-1 rounded-full pl-3.5",
        active
          ? cn("bg-brand", onClear ? "pr-1" : "pr-2.5")
          : "border border-border bg-card pr-3",
        !(active && onClear) && className,
      )}
    >
      <Text className={cn("text-[13px] font-bold", fg)} numberOfLines={1}>
        {label}
      </Text>
      {active && onClear ? null : (
        <DynamicIcon
          {...(active ? ICONS.close : ICONS.chevronDown)}
          size={14}
          className={fg}
        />
      )}
    </StyledPressableScale>
  );
  if (!(active && onClear)) return chip;

  return (
    <View
      className={cn(
        "h-9 flex-row items-center rounded-full bg-brand",
        className,
      )}
    >
      {chip}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Clear ${accessibilityLabel ?? label}`}
        onPress={() => {
          triggerHaptic("light");
          onClear();
        }}
        hitSlop={{ top: 6, bottom: 6, right: 6 }}
        className="h-9 justify-center pr-2.5 pl-1 active:opacity-60"
      >
        <DynamicIcon {...ICONS.close} size={14} className={fg} />
      </Pressable>
    </View>
  );
}

/**
 * Selectable chip (payment method): 36, r12; selected = brand ring on brand-soft. `multiple`
 * makes it a checkbox (one of several choices) instead of a radio.
 */
export function SelectChip({
  label,
  selected,
  multiple = false,
  onPress,
  className,
}: {
  label: string;
  selected: boolean;
  multiple?: boolean;
  onPress?: () => void;
  className?: string;
}) {
  return (
    <StyledPressableScale
      accessibilityRole={multiple ? "checkbox" : "radio"}
      accessibilityState={{ checked: selected }}
      onPress={() => {
        triggerHaptic("selection");
        onPress?.();
      }}
      hitSlop={{ top: 4, bottom: 4 }}
      className={cn(
        "h-9 items-center justify-center rounded-chip border px-3",
        selected ? "border-brand bg-brand-soft" : "border-border",
        className,
      )}
    >
      <Text
        className={cn(
          "text-[13px] font-bold",
          selected ? "text-brand-strong" : "text-foreground",
        )}
      >
        {label}
      </Text>
    </StyledPressableScale>
  );
}

/**
 * Category chip (Add expense row): 44, r14, a 32 tile + short name. Selected = the hue's tint
 * with a 1.5 px ring in the hue, and a card-coloured tile.
 */
export function CategoryChip({
  label,
  color,
  icon,
  selected,
  multiple = false,
  onPress,
  className,
}: {
  label: string;
  /** Hue key from `categories.color`. */
  color: string;
  /** Icon key from `categories.icon`. */
  icon: string;
  selected: boolean;
  /** A checkbox (one of several choices, e.g. a filter) instead of a radio. */
  multiple?: boolean;
  onPress?: () => void;
  /** e.g. `shrink` in a fixed row, where a long name ends in "…". */
  className?: string;
}) {
  const { fg, soft } = useCategoryColor(color);
  const scheme = useColorScheme();
  const colors = useThemeColors();
  // Dark: the bright tone at 12% for the selected fill (canvas: cd + "1F").
  const selectedBg = scheme === "dark" ? fg + "1F" : soft;
  return (
    <StyledPressableScale
      accessibilityRole={multiple ? "checkbox" : "radio"}
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      onPress={() => {
        triggerHaptic("selection");
        onPress?.();
      }}
      className={cn(
        "h-11 flex-row items-center gap-2 rounded-icon-button border-[1.5px] pr-3.5 pl-1.5",
        className,
      )}
      style={{
        backgroundColor: selected ? selectedBg : colors.raised,
        borderColor: selected ? fg : "transparent",
      }}
    >
      <View
        className="size-8 shrink-0 items-center justify-center rounded-[10px]"
        style={{ backgroundColor: selected ? colors.card : soft }}
      >
        <DynamicIcon {...categoryIcon(icon)} size={18} color={fg} />
      </View>
      <Text
        numberOfLines={1}
        className={cn(
          "shrink text-[13px]",
          selected
            ? "font-extrabold text-foreground"
            : "font-bold text-muted-foreground",
        )}
      >
        {label}
      </Text>
    </StyledPressableScale>
  );
}

/**
 * A single horizontal row of chips that bleeds to the screen/sheet edges (−20 margin, 20
 * padding), like the canvas's category row. Uses gesture-handler's ScrollView so it scrolls
 * inside a bottom sheet (React Native's loses the swipe to the sheet's pan gesture), and keeps
 * taps working while the keyboard is up.
 */
export function ChipRow({
  children,
  accessibilityLabel,
  className,
  ref,
  onLayout,
}: {
  children: ReactNode;
  accessibilityLabel?: string;
  className?: string;
  /** To scroll a chip into view. */
  ref?: Ref<ComponentRef<typeof ScrollView>>;
  onLayout?: (event: LayoutChangeEvent) => void;
}) {
  return (
    <ScrollView
      ref={ref}
      onLayout={onLayout}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="always"
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={{ marginHorizontal: -20, flexGrow: 0 }}
      contentContainerStyle={{
        paddingHorizontal: 20,
        gap: 8,
        alignItems: "center",
      }}
    >
      {className ? <View className={className}>{children}</View> : children}
    </ScrollView>
  );
}

const badgeVariants = cva("shrink self-start rounded-full px-2.5 py-[5px]", {
  variants: {
    tone: {
      success: "bg-success-soft",
      warning: "bg-warning-soft",
      destructive: "bg-destructive-soft",
      brand: "bg-brand-soft",
      neutral: "bg-raised",
    },
  },
  defaultVariants: { tone: "neutral" },
});

const badgeLabelVariants = cva("text-xs font-extrabold", {
  variants: {
    tone: {
      success: "text-success",
      warning: "text-warning-strong",
      destructive: "text-destructive-strong",
      brand: "text-brand-strong",
      neutral: "text-muted-foreground",
    },
  },
  defaultVariants: { tone: "neutral" },
});

/** Status pill: "On track for ₹27,800", "Over by ₹1,450", "Not enough data yet". */
export function Badge({
  children,
  tone,
  className,
}: VariantProps<typeof badgeVariants> & {
  children: string;
  className?: string;
}) {
  return (
    <View className={cn(badgeVariants({ tone }), className)}>
      <Text className={badgeLabelVariants({ tone })} numberOfLines={1}>
        {children}
      </Text>
    </View>
  );
}
