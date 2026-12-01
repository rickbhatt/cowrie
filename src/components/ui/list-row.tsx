import type { ReactNode } from "react";
import { View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import { StyledPressableOpacity } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { triggerHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import { ICONS } from "@/theme";

type ListRowProps = {
  title: string;
  /** Caption under the title, e.g. "Food & Dining · UPI". */
  subtitle?: string;
  /** Usually an `IconTile` / `CategoryTile`. */
  leading?: ReactNode;
  /** A bold amount on the right (entry rows). */
  amount?: string;
  /** e.g. `text-success` for income. */
  amountClassName?: string;
  /** A muted value on the right (settings rows: "25th of the month"). */
  value?: string;
  /** A trailing chevron, for rows that open another screen or sheet. */
  chevron?: boolean;
  /** Anything else on the right; rendered after amount/value. */
  trailing?: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  className?: string;
  titleClassName?: string;
  subtitleClassName?: string;
  accessibilityLabel?: string;
};

/**
 * One row in a list card. Entry rows (leading tile + title/subtitle + amount) are 60 tall with
 * 10/16 padding; settings rows (title + value + chevron, no leading) are 52.
 */
export function ListRow({
  title,
  subtitle,
  leading,
  amount,
  amountClassName,
  value,
  chevron,
  trailing,
  onPress,
  onLongPress,
  className,
  titleClassName,
  subtitleClassName,
  accessibilityLabel,
}: ListRowProps) {
  const content = (
    <>
      {leading}
      <View className="min-w-0 flex-1 gap-0.5">
        <Text variant="body" className={titleClassName} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text
            variant="caption"
            className={subtitleClassName}
            numberOfLines={1}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text className="text-[15px] font-semibold text-muted-foreground">
          {value}
        </Text>
      ) : null}
      {amount ? (
        <Text
          className={cn(
            "text-[15px] font-extrabold tabular-nums",
            amountClassName,
          )}
        >
          {amount}
        </Text>
      ) : null}
      {trailing}
      {chevron ? (
        <DynamicIcon {...ICONS.chevronRight} size={16} className="text-foreground" />
      ) : null}
    </>
  );

  const classes = cn(
    "flex-row items-center gap-3 px-4",
    leading ? "min-h-11 py-2.5" : "h-[52px]",
    className,
  );

  if (!onPress && !onLongPress)
    return <View className={classes}>{content}</View>;
  return (
    <StyledPressableOpacity
      accessibilityRole="button"
      accessibilityLabel={
        accessibilityLabel ??
        [title, subtitle, amount ?? value].filter(Boolean).join(", ")
      }
      // A long-press-only row stays silent on a plain tap.
      onPress={
        onPress &&
        (() => {
          triggerHaptic("light");
          onPress();
        })
      }
      onLongPress={onLongPress}
      className={classes}
    >
      {content}
    </StyledPressableOpacity>
  );
}

/** Hairline between settings rows, inset 16 from the left. */
export function ListDivider({ className }: { className?: string }) {
  return <View className={cn("ml-4 h-px bg-hairline", className)} />;
}

/** Uppercase label above a group of rows ("CYCLE", "APPEARANCE"). */
export function ListSectionLabel({
  children,
  className,
}: {
  children: string;
  className?: string;
}) {
  return (
    <Text
      role="heading"
      className={cn(
        "px-1.5 text-xs font-extrabold tracking-[0.5px] text-muted-foreground uppercase",
        className,
      )}
    >
      {children}
    </Text>
  );
}
