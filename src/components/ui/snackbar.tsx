import { useEffect } from "react";
import { Pressable, View } from "react-native";
import Animated, {
  Easing,
  FadeOutDown,
  useAnimatedStyle,
  useSharedValue,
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
  type SnackbarTone,
} from "@/stores/snackbar.store";
import { ICONS } from "@/theme";
import type { AppIcon } from "@/theme/icons";

/** Per tone: the default icon, its badge, and the accent for the icon and countdown. */
const TONES: Record<
  SnackbarTone,
  { icon: AppIcon; badge: string; accent: string; line: string }
> = {
  success: {
    icon: "check",
    badge: "bg-snackbar-success-soft",
    accent: "text-snackbar-success",
    line: "bg-snackbar-success",
  },
  error: {
    icon: "alert",
    badge: "bg-snackbar-error-soft",
    accent: "text-snackbar-error",
    line: "bg-snackbar-error",
  },
  info: {
    icon: "info",
    badge: "bg-snackbar-info-soft",
    accent: "text-snackbar-action",
    line: "bg-snackbar-action",
  },
};

/** A thin line along the bottom edge that runs out with the snackbar's time. */
function Countdown({
  durationMs,
  className,
}: {
  durationMs: number;
  className: string;
}) {
  const left = useSharedValue(1);
  useEffect(() => {
    left.value = withTiming(0, { duration: durationMs, easing: Easing.linear });
  }, [durationMs, left]);
  const style = useAnimatedStyle(() => ({ width: `${left.value * 100}%` }));

  return (
    <View
      pointerEvents="none"
      className="absolute right-[18px] bottom-0 left-[18px] h-0.5"
    >
      <Animated.View
        style={style}
        className={cn("h-full rounded-full opacity-70", className)}
      />
    </View>
  );
}

/**
 * The snackbar itself (min 56, r18, dark surface): a tinted icon badge for the tone, the
 * message, and an optional action ("Undo") with a countdown line. Tapping it dismisses it.
 * Use `showSnackbar()` to show one; this is exported for previews.
 */
export function Snackbar({
  snackbar,
  onAction,
  onDismiss,
  className,
}: {
  snackbar: Pick<
    SnackbarData,
    "message" | "tone" | "icon" | "actionLabel" | "durationMs"
  >;
  onAction?: () => void;
  onDismiss?: () => void;
  className?: string;
}) {
  const tone = TONES[snackbar.tone ?? "info"];
  const hasAction = Boolean(snackbar.actionLabel && onAction);

  return (
    <Pressable
      accessibilityRole="alert"
      accessibilityLiveRegion={
        snackbar.tone === "error" ? "assertive" : "polite"
      }
      onPress={onDismiss}
      disabled={!onDismiss}
      className={cn(
        "min-h-14 flex-row items-center gap-3 rounded-[18px] bg-snackbar py-2.5 pr-2 pl-3 shadow-snackbar",
        !hasAction && "pr-[18px]",
        className,
      )}
    >
      <View
        className={cn(
          "size-8 items-center justify-center rounded-full",
          tone.badge,
        )}
      >
        <DynamicIcon
          {...ICONS[snackbar.icon ?? tone.icon]}
          size={17}
          className={tone.accent}
        />
      </View>
      <Text
        className="flex-1 text-sm leading-5 font-semibold text-snackbar-foreground"
        numberOfLines={2}
      >
        {snackbar.message}
      </Text>
      {hasAction ? (
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          hitSlop={8}
          className="h-10 justify-center rounded-chip px-3.5 active:bg-snackbar-info-soft"
        >
          <Text className="text-[15px] font-extrabold text-snackbar-action">
            {snackbar.actionLabel}
          </Text>
        </Pressable>
      ) : null}
      {hasAction ? (
        <Countdown
          durationMs={snackbar.durationMs ?? SNACKBAR_DURATION_MS}
          className={tone.line}
        />
      ) : null}
    </Pressable>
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
 * 5 s (or on tap). Mount once near the root; `bottom` lifts it over a tab bar.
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

  // Errors also buzz: the user expected the action to work.
  useEffect(() => {
    if (current?.tone === "error") triggerHaptic("error");
  }, [current]);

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
        onDismiss={() => hide(current.id)}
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
