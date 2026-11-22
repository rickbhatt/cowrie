import { cva, type VariantProps } from "class-variance-authority";
import type { ReactNode } from "react";
import { View, type ViewProps } from "react-native";

import { StyledPressableScale } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { triggerHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";

/**
 * Canvas surfaces: white with a 1 px border in light, the elevation tone in dark (the border
 * token is close to the card there, so the same classes work in both).
 * - `card`: r24, p20 (summary, top categories).
 * - `list`: r20, 4 px vertical padding, for a stack of ListRows.
 * - `stat`: r18, p14 (Income / Spent / Left).
 */
const cardVariants = cva("border border-border bg-card", {
  variants: {
    variant: {
      card: "gap-3 rounded-card p-5",
      list: "rounded-[20px] py-1",
      stat: "gap-1.5 rounded-stat p-3.5",
    },
  },
  defaultVariants: { variant: "card" },
});

type CardProps = ViewProps &
  VariantProps<typeof cardVariants> & {
    className?: string;
    /** Makes the card pressable, with the canvas's .98 press-scale. */
    onPress?: () => void;
    accessibilityLabel?: string;
  };

export function Card({
  variant,
  className,
  onPress,
  accessibilityLabel,
  ...props
}: CardProps) {
  const classes = cn(cardVariants({ variant }), className);
  if (!onPress) return <View className={classes} {...props} />;
  return (
    <StyledPressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      config={{ minScale: 0.98 }}
      onPress={() => {
        triggerHaptic("light");
        onPress();
      }}
      className={classes}
    >
      {props.children}
    </StyledPressableScale>
  );
}

/** A stat card: a caption label over an amount (Income / Spent / Left). */
export function StatCard({
  label,
  value,
  valueClassName,
  onPress,
  className,
}: {
  label: string;
  value: ReactNode;
  /** e.g. `text-success` for "Left". */
  valueClassName?: string;
  onPress?: () => void;
  className?: string;
}) {
  return (
    <Card
      variant="stat"
      onPress={onPress}
      accessibilityLabel={
        onPress && typeof value === "string" ? `${label} ${value}` : undefined
      }
      className={cn("flex-1", className)}
    >
      <Text className="text-xs font-bold text-muted-foreground">{label}</Text>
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
