import { useEffect } from "react";
import { Pressable, View } from "react-native";
import Animated, {
  FadeOutDown,
  withSpring,
  withTiming,
  type EntryAnimationsValues,
  type LayoutAnimation,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DynamicIcon } from "@/components/dynamic-icon";
import { Text } from "@/components/ui/text";
import { triggerHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import {
  SNACKBAR_DURATION_MS,
  useSnackbarStore,
  type Snackbar as SnackbarData,
} from "@/stores/snackbar.store";
import { ICONS } from "@/theme";

/**
 * The snackbar itself (56, r18, dark surface, brand "Undo"). Use `showSnackbar()` to show one;
 * this is exported for previews.
 */
export function Snackbar({
  snackbar,
  onAction,
  className,
}: {
  snackbar: Pick<SnackbarData, "message" | "icon" | "actionLabel">;
  onAction?: () => void;
  className?: string;
}) {
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      className={cn(
        "h-14 flex-row items-center gap-3 rounded-[18px] bg-snackbar pr-2 pl-[18px] shadow-snackbar",
        className,
      )}
    >
      {snackbar.icon ? (
        <DynamicIcon
          {...ICONS[snackbar.icon]}
          size={18}
          className="text-snackbar-muted"
        />
      ) : null}
      <Text
        className="flex-1 text-sm font-semibold text-snackbar-foreground"
        numberOfLines={1}
      >
        {snackbar.message}
      </Text>
      {snackbar.actionLabel && onAction ? (
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          hitSlop={8}
          className="h-10 justify-center rounded-chip px-3.5 active:opacity-60"
        >
          <Text className="text-[15px] font-extrabold text-snackbar-action">
            {snackbar.actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** How far the snackbar rises as it comes in. */
const RISE = 24;

/**
 * Comes in with a short rise and a fade: a well-damped spring (damping ratio ≈ 0.8), so it
 * settles with at most a hair of overshoot instead of bouncing.
 */
function enter(_values: EntryAnimationsValues): LayoutAnimation {
  "worklet";
  return {
    initialValues: { opacity: 0, transform: [{ translateY: RISE }] },
    animations: {
      opacity: withTiming(1, { duration: 160 }),
      transform: [
        { translateY: withSpring(0, { damping: 28, stiffness: 300 }) },
      ],
    },
  };
}

/**
 * Renders the current snackbar from the store, rising in and leaving after
 * 5 s. Mount once near the root; `bottom` lifts it over a tab bar.
 */
export function SnackbarHost({ bottom }: { bottom?: number }) {
  const current = useSnackbarStore((s) => s.current);
  const hide = useSnackbarStore((s) => s.hide);
  const runAction = useSnackbarStore((s) => s.runAction);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!current) return;
    const timer = setTimeout(
      () => hide(current.id),
      current.durationMs ?? SNACKBAR_DURATION_MS,
    );
    return () => clearTimeout(timer);
  }, [current, hide]);

  if (!current) return null;
  return (
    <Animated.View
      key={current.id}
      entering={enter}
      exiting={FadeOutDown.duration(180)}
      pointerEvents="box-none"
      className="absolute right-4 left-4"
      style={{ bottom: bottom ?? insets.bottom + 16 }}
    >
      <Snackbar
        snackbar={current}
        onAction={
          current.onAction
            ? () => {
                triggerHaptic("light");
                runAction(current.id);
              }
            : undefined
        }
      />
    </Animated.View>
  );
}
