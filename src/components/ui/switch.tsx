import * as SwitchPrimitives from "@rn-primitives/switch";
import Animated, {
  useAnimatedStyle,
  withSpring,
} from "react-native-reanimated";

import { triggerHaptic } from "@/lib/haptics";
import { CLAMPED_SPRING } from "@/lib/motion";
import { cn } from "@/lib/utils";

/** Track 52 × 32 with a 1.5 px outline, thumb 24: it travels 49 - 24 - 2 × 2.5 px inset. */
const TRAVEL = 20;

/**
 * Toggle (react-native-reusables Switch, sized for touch). NB boards: on = yellow track with an
 * ink outline; off = the faint track with the same outline. The knob springs between them.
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
        "h-8 w-[52px] shrink-0 flex-row items-center rounded-full border-[1.5px] px-[2.5px]",
        checked ? "border-on-accent bg-primary" : "border-ink bg-faint",
        disabled && "opacity-50",
        className,
      )}
      {...props}
    >
      <Animated.View style={thumbStyle}>
        <SwitchPrimitives.Thumb className="size-6 rounded-full bg-knob" />
      </Animated.View>
    </SwitchPrimitives.Root>
  );
}

export { Switch };
