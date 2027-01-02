import { useEffect } from "react";
import { Pressable, View } from "react-native";
import Animated, {
  Easing,
  FadeOutDown,
  FadeOutUp,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type EntryAnimationsValues,
  type LayoutAnimation,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DynamicIcon } from "@/components/dynamic-icon";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { triggerHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import { useSheetIsUp } from "@/stores/open-sheets.store";
import {
  SNACKBAR_DURATION_MS,
  useSnackbarStore,
} from "@/stores/snackbar.store";
import { ICONS } from "@/theme";
import type { AppIcon, Snackbar as SnackbarData, SnackbarTone } from "@/types";

/** Per tone: the default icon, the pastel fill, and the solid badge and countdown. */
const TONES: Record<
  SnackbarTone,
  { icon: AppIcon; soft: string; solid: string }
> = {
  success: {
    icon: "check",
    soft: "bg-snackbar-success-soft",
    solid: "bg-snackbar-success",
  },
  error: {
    icon: "alert",
    soft: "bg-snackbar-error-soft",
    solid: "bg-snackbar-error",
  },
  info: {
    icon: "info",
    soft: "bg-snackbar-info-soft",
    solid: "bg-snackbar-info",
  },
};

/** A 4 px bar along the bottom edge that runs out with the snackbar's time. */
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
      className="absolute right-0 bottom-0 left-0 h-1 bg-snackbar-track"
    >
      <Animated.View style={style} className={cn("h-full", className)} />
    </View>
  );
}

/**
 * The snackbar itself (NB "Snackbars" board): pastel tone fill, 1.5 px ink outline, no shadow
 * (only the action casts one), r16, min 64. A solid tone badge (32, r10) with a white glyph,
 * the message (15/800) and an optional tertiary action ("Undo") with a countdown bar. Tapping
 * it dismisses it. Use `showSnackbar()` to show one; this is exported for previews.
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
        "min-h-16 flex-row items-center gap-3 overflow-hidden rounded-2xl border-[1.5px] border-ink pt-3 pr-3 pb-3.5 pl-3",
        tone.soft,
        className,
      )}
    >
      <View
        className={cn(
          "size-8 items-center justify-center rounded-[10px] border-[1.5px] border-ink",
          tone.solid,
        )}
      >
        <DynamicIcon
          {...ICONS[snackbar.icon ?? tone.icon]}
          size={18}
          className="text-white"
        />
      </View>
      <View className="min-w-0 flex-1 gap-px">
        <Text
          className="text-[15px] leading-5 font-extrabold text-snackbar-foreground"
          numberOfLines={2}
        >
          {snackbar.message}
        </Text>
      </View>
      {hasAction ? (
        <Button
          variant="tertiary"
          size="sm"
          haptic={false}
          hitSlop={8}
          className="rounded-xl px-3.5"
          labelClassName="text-[14px] font-extrabold"
          onPress={onAction}
        >
          {snackbar.actionLabel}
        </Button>
      ) : null}
      {hasAction ? (
        <Countdown
          durationMs={snackbar.durationMs ?? SNACKBAR_DURATION_MS}
          className={tone.solid}
        />
      ) : null}
    </Pressable>
  );
}

/** How far the snackbar travels as it comes in. */
const TRAVEL = 24;

/**
 * Comes in with a short move from its edge of the screen and a fade: a well-damped spring (damping ratio ≈ 0.8), so it
 * settles with at most a hair of overshoot instead of bouncing.
 */
function enterFrom(offset: number): LayoutAnimation {
  "worklet";
  return {
    initialValues: { opacity: 0, transform: [{ translateY: offset }] },
    animations: {
      opacity: withTiming(1, { duration: 160 }),
      transform: [
        { translateY: withSpring(0, { damping: 28, stiffness: 300 }) },
      ],
    },
  };
}

function enterFromBelow(_values: EntryAnimationsValues): LayoutAnimation {
  "worklet";
  return enterFrom(TRAVEL);
}

function enterFromAbove(_values: EntryAnimationsValues): LayoutAnimation {
  "worklet";
  return enterFrom(-TRAVEL);
}

/**
 * Renders the current snackbar from the store, rising in and leaving after
 * 5 s (or on tap). Mount once near the root, above the sheets; `bottom` lifts it over a tab bar.
 * While a sheet is up it goes to the top of the screen, clear of the sheet's buttons and the
 * keyboard, and comes and goes by that edge.
 */
export function SnackbarHost({ bottom }: { bottom?: number }) {
  const current = useSnackbarStore((s) => s.current);
  const hide = useSnackbarStore((s) => s.hide);
  const runAction = useSnackbarStore((s) => s.runAction);
  const insets = useSafeAreaInsets();
  const overSheet = useSheetIsUp();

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
      entering={overSheet ? enterFromAbove : enterFromBelow}
      exiting={(overSheet ? FadeOutUp : FadeOutDown).duration(180)}
      pointerEvents="box-none"
      className="absolute right-3 left-3"
      style={
        overSheet
          ? { top: insets.top + 8 }
          : { bottom: bottom ?? insets.bottom + 16 }
      }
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
