import { View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import { StyledPressableScale } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { triggerHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import { ICONS } from "@/theme";

/**
 * The entry sheets' date row: a full-width field (raised, r14, like the note field) with a
 * brand calendar tile, a "Date" caption over the picked day and a chevron, so it reads as
 * something to pick rather than another chip. Opens the date picker.
 */
export function DateField({
  label,
  onPress,
  className,
}: {
  /** The picked day, e.g. "Today · Sun, 22 Nov". */
  label: string;
  onPress: () => void;
  className?: string;
}) {
  return (
    <StyledPressableScale
      accessibilityRole="button"
      accessibilityLabel={`Date: ${label}`}
      accessibilityHint="Opens the calendar"
      onPress={() => {
        triggerHaptic("selection");
        onPress();
      }}
      className={cn(
        "h-[52px] flex-row items-center gap-2.5 rounded-icon-button bg-raised pr-3 pl-2.5",
        className,
      )}
    >
      <View className="size-8 items-center justify-center rounded-[10px] bg-brand-soft">
        <DynamicIcon
          {...ICONS.calendar}
          size={17}
          className="text-brand-strong"
        />
      </View>
      <View className="flex-1">
        <Text className="text-[11px] font-bold text-muted-foreground">
          Date
        </Text>
        <Text className="text-sm font-bold" numberOfLines={1}>
          {label}
        </Text>
      </View>
      <DynamicIcon
        {...ICONS.chevronRight}
        size={16}
        className="text-muted-foreground"
      />
    </StyledPressableScale>
  );
}
