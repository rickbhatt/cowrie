import { cva, type VariantProps } from "class-variance-authority";
import type { ReactNode } from "react";
import { View, type ViewProps } from "react-native";

import { StyledPressableScale } from "@/components/ui/button";
import { HardPressable } from "@/components/ui/hard-pressable";
import { Text } from "@/components/ui/text";
import { triggerHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import { hardShadow, useColorScheme } from "@/theme";
import type { HardShadowLevel } from "@/types";

/**
 * NB surfaces. Calm ones (lists, charts, Top categories) have a 1.5 px ink outline and no
 * shadow; bold and hero ones add a hard offset shadow.
 * - `card`: calm, r18, p20.
 * - `list`: calm, r16, 4 px vertical padding, for a stack of ListRows (hairlines between them,
 *   never a shadow per row).
 * - `stat`: bold, r14, p14 (Income / Spent / Left so far).
 * - `elevated`: hero outline (2.5 px) with the 5 px shadow, r18 (Insights summary).
 * - `hero`: Home "Spent of income": yellow with an ink outline in light, card with a yellow
 *   outline in dark, 5 px shadow.
 */
const cardVariants = cva("", {
  variants: {
    variant: {
      card: "gap-3 rounded-card border-[1.5px] border-ink bg-card p-5",
      list: "rounded-list border-[1.5px] border-ink bg-card py-1",
      stat: "justify-between gap-1.5 rounded-stat border-2 border-ink bg-card p-3.5",
      elevated: "gap-3 rounded-card border-[2.5px] border-ink bg-card p-5",
      hero: "gap-3 rounded-card border-[2.5px] border-hero-line bg-hero-bg p-5",
    },
  },
  defaultVariants: { variant: "card" },
});

type CardVariant = NonNullable<VariantProps<typeof cardVariants>["variant"]>;

/**
 * Hard shadow level per variant. Applied as a JS `boxShadow` (static cards) or animated by
 * `HardPressable` (pressable ones); NativeWind's `shadow-*` classes don't reach native views.
 */
const SHADOWS: Record<CardVariant, HardShadowLevel | null> = {
  card: null,
  list: null,
  stat: "bold",
  elevated: "dialog",
  hero: "hero",
};

type CardProps = ViewProps &
  VariantProps<typeof cardVariants> & {
    className?: string;
    /** Drops the variant's hard shadow (e.g. calm stat cards in Cycle history). */
    flat?: boolean;
    /** Makes the card pressable: shadowed cards collapse their shadow, calm ones scale .98. */
    onPress?: () => void;
    accessibilityLabel?: string;
  };

export function Card({
  variant,
  className,
  flat,
  onPress,
  accessibilityLabel,
  style,
  ...props
}: CardProps) {
  const scheme = useColorScheme();
  const level = flat ? null : SHADOWS[variant ?? "card"];
  const base = cn(cardVariants({ variant }), className);
  if (!onPress)
    return (
      <View
        className={base}
        style={[
          level ? { boxShadow: hardShadow(level, scheme) } : null,
          style,
        ]}
        {...props}
      />
    );

  const handlePress = () => {
    triggerHaptic("light");
    onPress();
  };
  if (level) {
    return (
      <HardPressable
        level={level}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={handlePress}
        className={base}
      >
        {props.children}
      </HardPressable>
    );
  }
  return (
    <StyledPressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      config={{ minScale: 0.98 }}
      onPress={handlePress}
      className={base}
    >
      {props.children}
    </StyledPressableScale>
  );
}

/** A stat card: a caption label over an amount (Income / Spent / Left so far). */
export function StatCard({
  label,
  value,
  valueClassName,
  onPress,
  flat,
  className,
}: {
  label: string;
  value: ReactNode;
  /** e.g. `text-success` for "Left". */
  valueClassName?: string;
  onPress?: () => void;
  /** No hard shadow, 1.5 px outline: a calm stat (Cycle history). */
  flat?: boolean;
  className?: string;
}) {
  return (
    <Card
      variant="stat"
      flat={flat}
      onPress={onPress}
      accessibilityLabel={
        onPress && typeof value === "string" ? `${label} ${value}` : undefined
      }
      className={cn("flex-1", className)}
    >
      <Text className="text-[13px] font-bold text-muted-foreground">
        {label}
      </Text>
      <Text
        variant="amount"
        className={valueClassName}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Text>
    </Card>
  );
}

export { cardVariants };
