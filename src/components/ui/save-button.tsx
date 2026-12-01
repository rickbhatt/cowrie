import { useEffect, useRef, useState } from "react";
import Animated, { ReduceMotion, ZoomIn } from "react-native-reanimated";

import { DynamicIcon } from "@/components/dynamic-icon";
import { Button } from "@/components/ui/button";
import { SAVE_CONFIRM_MS } from "@/lib/motion";
import { ICONS } from "@/theme";
import type { ButtonProps } from "@/types";

const CHECK_IN = ZoomIn.springify()
  .damping(14)
  .stiffness(260)
  .reduceMotion(ReduceMotion.System);

/**
 * A sheet's Save button. Once `saved`, its label turns into a check (canvas: "the button
 * morphs to a check, then the sheet dismisses"); pair it with `useSaveConfirm`.
 */
export function SaveButton({
  saved,
  children,
  accessibilityLabel,
  ...props
}: ButtonProps & { saved: boolean }) {
  return (
    <Button
      {...props}
      accessibilityLabel={saved ? "Saved" : accessibilityLabel}
    >
      {saved ? (
        <Animated.View entering={CHECK_IN}>
          <DynamicIcon {...ICONS.checkBold} size={26} />
        </Animated.View>
      ) : (
        children
      )}
    </Button>
  );
}

/**
 * The moment between a save and the sheet closing: `confirm(close)` shows the check and runs
 * `close` after `SAVE_CONFIRM_MS`. `cancel` drops a pending close (the user closed the sheet
 * first); `reset` clears the check for the next time the sheet opens (safe during render).
 */
export function useSaveConfirm() {
  const [saved, setSaved] = useState(false);
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancel = () => {
    if (pending.current) clearTimeout(pending.current);
    pending.current = null;
  };
  useEffect(() => cancel, []);

  return {
    saved,
    confirm: (close: () => void) => {
      cancel();
      setSaved(true);
      pending.current = setTimeout(() => {
        pending.current = null;
        close();
      }, SAVE_CONFIRM_MS);
    },
    cancel,
    reset: () => setSaved(false),
  };
}
