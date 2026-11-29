import { View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import { StyledPressableScale } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { triggerHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import { ICONS } from "@/theme";

/**
 * The entry sheets' date row: a full-width input-style field (56, raised, r16, 1.5 px ink
 * outline, like the note field) with a brand-soft calendar tile, a "Date" caption over the picked day and a chevron, so it reads as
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
        "h-14 flex-row items-center gap-3 rounded-button border-[1.5px] border-ink bg-raised pr-3.5 pl-3",
        className,
      )}
    >
      <View className="size-8 items-center justify-center rounded-[10px] border-[1.5px] border-ink bg-brand-soft">
        <DynamicIcon {...ICONS.calendar} size={18} className="text-brand-text" />
      </View>
      <View className="flex-1">
        <Text className="text-xs font-bold text-muted-foreground">Date</Text>
        <Text className="text-base font-extrabold" numberOfLines={1}>
          {label}
        </Text>
      </View>
      <DynamicIcon
        {...ICONS.chevronRight}
        size={18}
        className="text-muted-foreground"
      />
    </StyledPressableScale>
  );
}
