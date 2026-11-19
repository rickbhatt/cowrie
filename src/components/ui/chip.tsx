import { cva, type VariantProps } from "class-variance-authority";
import type { ReactNode } from "react";
import { View } from "react-native";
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
 * Filter chip (Expenses filters, cycle switcher): a 36 pill. Idle = card with a border and a
 * ▾; active = solid brand with a ✕ that clears the filter.
 */
export function FilterChip({
  label,
  active = false,
  onPress,
  className,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  className?: string;
}) {
  return (
    <StyledPressableScale
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      className={cn(
        "h-9 flex-row items-center gap-1 rounded-full pl-3.5",
        active ? "bg-brand pr-2.5" : "border border-border bg-card pr-3",
        className,
      )}
    >
      <Text
        className={cn(
          "text-[13px] font-bold",
          active ? "text-primary-foreground" : "text-foreground",
        )}
      >
        {label}
      </Text>
      <DynamicIcon
        {...(active ? ICONS.close : ICONS.chevronDown)}
        size={14}
        className={active ? "text-primary-foreground" : "text-foreground"}
      />
    </StyledPressableScale>
  );
}

/** Selectable chip (payment method): 36, r12; selected = brand ring on brand-soft. */
export function SelectChip({
  label,
  selected,
  onPress,
  className,
}: {
  label: string;
  selected: boolean;
  onPress?: () => void;
  className?: string;
}) {
  return (
    <StyledPressableScale
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPressIn={() => triggerHaptic("selection")}
      onPress={onPress}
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
  onPress,
}: {
  label: string;
  /** Hue key from `categories.color`. */
  color: string;
  /** Icon key from `categories.icon`. */
  icon: string;
  selected: boolean;
  onPress?: () => void;
}) {
  const { fg, soft } = useCategoryColor(color);
  const scheme = useColorScheme();
  const colors = useThemeColors();
  // Dark: the bright tone at 12% for the selected fill (canvas: cd + "1F").
  const selectedBg = scheme === "dark" ? fg + "1F" : soft;
  return (
    <StyledPressableScale
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      onPressIn={() => triggerHaptic("selection")}
      onPress={onPress}
      className="h-11 flex-row items-center gap-2 rounded-icon-button border-[1.5px] pr-3.5 pl-1.5"
      style={{
        backgroundColor: selected ? selectedBg : colors.raised,
        borderColor: selected ? fg : "transparent",
      }}
    >
      <View
        className="size-8 items-center justify-center rounded-[10px]"
        style={{ backgroundColor: selected ? colors.card : soft }}
      >
        <DynamicIcon {...categoryIcon(icon)} size={18} color={fg} />
      </View>
      <Text
        className={cn(
          "text-[13px]",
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
}: {
  children: ReactNode;
  accessibilityLabel?: string;
  className?: string;
}) {
  return (
    <ScrollView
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
