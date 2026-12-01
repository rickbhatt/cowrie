import { styled } from "nativewind";
import { createAnimatedPressable } from "pressto";
import type { ComponentProps } from "react";

import {
  HARD_SHADOW_OFFSET,
  hardShadowColor,
  useColorScheme,
} from "@/theme";
import type { HardShadowLevel } from "@/types";

type HardPressMeta = { offset: number; color: string; flat: boolean };

/**
 * NB press: the surface slides into its hard shadow (translate by the offset) while the shadow
 * collapses to 0, over ~90 ms. `flat` (unselected or disabled) draws no shadow and only scales
 * a little, like a calm element.
 */
const HardPress = styled(
  createAnimatedPressable<HardPressMeta>((progress, { metadata }) => {
    "worklet";
    const { offset, color, flat } = metadata;
    // Without a shadow it presses like a calm element: a slight scale. An empty list, not
    // "none": Reanimated maps "none" to undefined, which leaves the old shadow drawn when a
    // button turns disabled after mount.
    if (flat || offset === 0)
      return { boxShadow: [], transform: [{ scale: 1 - 0.04 * progress }] };
    const moved = offset * progress;
    const left = offset - moved;
    return {
      transform: [{ translateX: moved }, { translateY: moved }],
      boxShadow: `${left}px ${left}px 0px ${color}`,
    };
  }),
);

/** The press duration on the boards. */
const PRESS_MS = 90;

type HardPressableProps = Omit<
  ComponentProps<typeof HardPress>,
  "metadata"
> & {
  /** Shadow level; its colour follows the theme rule (see `hard-shadow.ts`). */
  level: HardShadowLevel;
  /** No shadow and no press travel (e.g. an unselected chip). Disabled implies flat. */
  flat?: boolean;
  className?: string;
};

/**
 * A pressable with a hard offset shadow (buttons, the centre Add, summary cards, the selected
 * chip). Disabled and `flat` ones lose the shadow and don't move.
 */
export function HardPressable({
  level,
  flat,
  disabled,
  ...props
}: HardPressableProps) {
  const scheme = useColorScheme();
  const isFlat = Boolean(flat || disabled);
  return (
    <HardPress
      // Remount when the shadow comes or goes. Updating the animated style in place (shadow →
      // empty list) doesn't reliably clear the shadow drawn on the native view, so a button
      // that turns disabled could keep it; a fresh mount starts from the right style.
      key={isFlat ? "flat" : "raised"}
      animationType="timing"
      animationConfig={{ duration: PRESS_MS }}
      disabled={disabled}
      metadata={{
        offset: HARD_SHADOW_OFFSET[level],
        color: hardShadowColor(level, scheme),
        flat: isFlat,
      }}
      {...props}
    />
  );
}
