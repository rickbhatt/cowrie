import { DynamicIcon } from "@/components/dynamic-icon";
import { StyledPressableScale } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { triggerHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import { ICONS } from "@/theme";

/** The entry sheets' outlined date button: calendar icon + "Today". Opens the date picker. */
export function DateButton({
  label,
  onPress,
  className,
}: {
  label: string;
  onPress: () => void;
  className?: string;
}) {
  return (
    <StyledPressableScale
      accessibilityRole="button"
      accessibilityLabel={`Date: ${label}`}
      onPress={() => {
        triggerHaptic("selection");
        onPress();
      }}
      hitSlop={{ top: 4, bottom: 4 }}
      className={cn(
        "h-9 shrink-0 flex-row items-center gap-[5px] rounded-chip border border-border px-2.5",
        className,
      )}
    >
      <DynamicIcon {...ICONS.calendar} size={15} className="text-foreground" />
      <Text className="text-[13px] font-bold">{label}</Text>
    </StyledPressableScale>
  );
}
