import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentRef, ReactNode, Ref } from "react";
import { Pressable, View, type LayoutChangeEvent } from "react-native";
import { ScrollView } from "react-native-gesture-handler";

import { DynamicIcon } from "@/components/dynamic-icon";
import { StyledPressableScale } from "@/components/ui/button";
import { HardPressable } from "@/components/ui/hard-pressable";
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
 * Filter chip (Expenses filters): a 36 pill. Idle = card with a 1.5 px ink outline and a ▾;
 * active = yellow with an ink outline and a ✕. Pressing the chip opens its picker; with `onClear` the ✕ is its own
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
  const fg = active ? "text-on-accent" : "text-foreground";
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
          ? onClear
            ? "pr-1"
            : "border-[1.5px] border-on-accent bg-primary pr-2.5"
          : "border-[1.5px] border-ink bg-card pr-3",
        !(active && onClear) && className,
      )}
    >
      <Text
        className={cn(
          "text-[15px]",
          active ? "font-extrabold" : "font-bold",
          fg,
        )}
        numberOfLines={1}
      >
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
        "h-9 flex-row items-center rounded-full border-[1.5px] border-on-accent bg-primary",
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
 * Selectable chip (payment method): 40, r12, a 1 px outline; selected = brand-soft with a
 * brand outline. `multiple`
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
        "h-10 items-center justify-center rounded-chip border px-3",
        selected ? "border-brand bg-brand-soft" : "border-ink bg-card",
        className,
      )}
    >
      <Text
        className={cn(
          "text-[15px]",
          selected ? "font-extrabold text-brand-text" : "font-bold text-foreground",
        )}
      >
        {label}
      </Text>
    </StyledPressableScale>
  );
}

/**
 * Category chip (Add expense row): 44, r14, a 32 solid category tile + short name, with a
 * 1.5 px ink outline and no shadow. Unselected = card fill. Selected = the hue's pastel
 * (light) or the raised surface (dark), with a heavier label.
 */
export function CategoryChip({
  label,
  color,
  icon,
  selected,
  multiple = false,
  idleSurface = "card",
  onPress,
  className,
}: {
  label: string;
  /** Hue key from `categories.color`. */
  color: string;
  /** Icon key from `categories.icon`. */
  icon: string;
  selected: boolean;
  /** Unselected fill: `card` in the Add expense row, `raised` in sheets' category grids. */
  idleSurface?: "card" | "raised";
  /** A checkbox (one of several choices, e.g. a filter) instead of a radio. */
  multiple?: boolean;
  onPress?: () => void;
  /** e.g. `shrink` in a fixed row, where a long name ends in "…". */
  className?: string;
}) {
  const { solid, glyph, pastel } = useCategoryColor(color);
  const scheme = useColorScheme();
  const colors = useThemeColors();
  const selectedBg = scheme === "dark" ? colors.raised : pastel;
  return (
    <HardPressable
      level="bold"
      flat
      accessibilityRole={multiple ? "checkbox" : "radio"}
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      onPress={() => {
        triggerHaptic("selection");
        onPress?.();
      }}
      className={cn(
        "h-11 flex-row items-center gap-2 rounded-icon-button border-[1.5px] border-ink pr-3.5 pl-1.5",
        !selected && (idleSurface === "raised" ? "bg-raised" : "bg-card"),
        className,
      )}
      style={selected ? { backgroundColor: selectedBg } : undefined}
    >
      <View
        className="size-8 shrink-0 items-center justify-center rounded-[10px] border-[1.5px] border-ink"
        style={{ backgroundColor: solid }}
      >
        <DynamicIcon {...categoryIcon(icon)} size={18} color={glyph} />
      </View>
      <Text
        numberOfLines={1}
        className={cn(
          "shrink text-[15px]",
          selected
            ? "font-extrabold text-foreground"
            : "font-bold text-muted-foreground",
        )}
      >
        {label}
      </Text>
    </HardPressable>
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
        paddingVertical: 2,
        gap: 8,
        alignItems: "center",
      }}
    >
      {className ? <View className={className}>{children}</View> : children}
    </ScrollView>
  );
}

const badgeVariants = cva(
  "shrink flex-row items-center gap-1 self-start rounded-full px-2.5 py-[5px]",
  {
    variants: {
      tone: {
        success: "bg-success-soft",
        /** Approaching budget: amber with an outline and a warning icon. */
        warning: "border-[1.5px] border-warning-strong bg-warning-soft py-1",
        /** Over budget: the only solid red surface in the app, with an icon. */
        destructive: "border-[1.5px] border-ink bg-destructive py-1",
        brand: "bg-brand-soft",
        neutral: "bg-raised",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

const badgeLabelVariants = cva("text-xs font-extrabold", {
  variants: {
    tone: {
      success: "text-success",
      warning: "text-warning-strong",
      destructive: "text-destructive-foreground",
      brand: "text-brand-strong",
      neutral: "text-muted-foreground",
    },
  },
  defaultVariants: { tone: "neutral" },
});

/**
 * Status pill: "On track for ₹27,800", "Over by ₹1,450", "Not enough data yet". Warnings carry
 * an icon as well as words, never colour alone.
 */
export function Badge({
  children,
  tone,
  className,
  labelClassName,
}: VariantProps<typeof badgeVariants> & {
  children: string;
  className?: string;
  /** e.g. `text-[13px]` where a board sets a larger label. */
  labelClassName?: string;
}) {
  const label = cn(badgeLabelVariants({ tone }), labelClassName);
  const warns = tone === "warning" || tone === "destructive";
  return (
    <View className={cn(badgeVariants({ tone }), className)}>
      {warns ? (
        <DynamicIcon {...ICONS.warning} size={13} className={label} />
      ) : null}
      <Text className={cn("shrink", label)} numberOfLines={1}>
        {children}
      </Text>
    </View>
  );
}
