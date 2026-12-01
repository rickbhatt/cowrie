import { View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import { ICONS } from "@/theme";
import type { DynamicIconProps } from "@/types";

/**
 * Empty screen body (Expenses · Empty): a 96 r24 brand-soft tile with a 40 line icon, a 22 title,
 * a muted line of copy and an optional primary action.
 */
export function EmptyState({
  icon = ICONS.receipt,
  title,
  description,
  actionLabel,
  actionIcon = ICONS.add,
  onAction,
  className,
}: {
  icon?: Pick<DynamicIconProps, "family" | "name">;
  title: string;
  description?: string;
  actionLabel?: string;
  /** The action button's icon; null for none. */
  actionIcon?: Pick<DynamicIconProps, "family" | "name"> | null;
  onAction?: () => void;
  className?: string;
}) {
  return (
    <View
      className={cn(
        "flex-1 items-center justify-center gap-3.5 px-5",
        className,
      )}
    >
      <View className="size-24 items-center justify-center rounded-[24px] bg-brand-soft">
        <DynamicIcon
          {...(icon as DynamicIconProps)}
          size={40}
          className="text-brand-text"
        />
      </View>
      <Text
        role="heading"
        className="mt-1.5 text-center text-[22px] font-extrabold tracking-[-0.4px]"
      >
        {title}
      </Text>
      {description ? (
        <Text className="text-center text-[15px] leading-[22px] text-muted-foreground">
          {description}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <Button size="action" className="mt-2 px-6" onPress={onAction}>
          {actionIcon ? (
            <DynamicIcon {...(actionIcon as DynamicIconProps)} size={20} />
          ) : null}
          <Text className="font-bold">{actionLabel}</Text>
        </Button>
      ) : null}
    </View>
  );
}
