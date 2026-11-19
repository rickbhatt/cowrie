import * as SwitchPrimitives from "@rn-primitives/switch";
import Animated, {
  useAnimatedStyle,
  withSpring,
} from "react-native-reanimated";

import { triggerHaptic } from "@/lib/haptics";
import { CLAMPED_SPRING } from "@/lib/motion";
import { cn } from "@/lib/utils";

/** Track 52 × 32, thumb 26: the thumb travels 52 - 26 - 2 × 3 px inset. */
const TRAVEL = 20;

/**
 * Toggle (react-native-reusables Switch, sized for touch). The canvas has no switch, so it is
 * built from tokens: brand track when on, faint grey when off, a white thumb that springs.
 */
function Switch({
  className,
  checked,
  onCheckedChange,
  disabled,
  ...props
}: SwitchPrimitives.RootProps & React.RefAttributes<SwitchPrimitives.RootRef>) {
  const thumbStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: withSpring(checked ? TRAVEL : 0, CLAMPED_SPRING),
      },
    ],
  }));

  return (
    <SwitchPrimitives.Root
      checked={checked}
      onCheckedChange={(next) => {
        triggerHaptic("selection");
        onCheckedChange(next);
      }}
      disabled={disabled}
      className={cn(
        "h-8 w-[52px] shrink-0 flex-row items-center rounded-full px-[3px]",
        checked ? "bg-brand" : "bg-faint",
        disabled && "opacity-50",
        className,
      )}
      {...props}
    >
      <Animated.View style={thumbStyle}>
        <SwitchPrimitives.Thumb className="size-[26px] rounded-full bg-primary-foreground shadow-segment" />
      </Animated.View>
    </SwitchPrimitives.Root>
  );
}

export { Switch };
