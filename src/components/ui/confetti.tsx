import { useEffect, useMemo } from "react";
import { useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

import { CONFETTI_TOTAL_MS, confettiPieces } from "@/lib/confetti";
import { useReduceMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useConfettiStore } from "@/stores/confetti.store";
import { categoryColor, useColorScheme, useThemeColors } from "@/theme";
import type { CategoryColor, ConfettiPiece } from "@/types";

/** Other hues in a burst besides the goal's own and the yellow accent. */
const EXTRA_HUES: readonly CategoryColor[] = [
  "pink",
  "teal",
  "blue",
  "orange",
  "violet",
];

/** Starts above the top edge and falls past the bottom one. */
const START_Y = -24;

function Piece({ piece, height }: { piece: ConfettiPiece; height: number }) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(
      withDelay(
        piece.delayMs,
        withTiming(1, { duration: piece.fallMs, easing: Easing.linear }),
      ),
    );
  }, [piece, progress]);
  const style = useAnimatedStyle(() => {
    const p = progress.value;
    // Mostly a steady fall, a little faster at the end: in view at once, never floaty.
    const fall = 0.75 * p + 0.25 * p * p;
    return {
      opacity: p > 0.85 ? (1 - p) / 0.15 : 1,
      transform: [
        {
          translateX:
            piece.x + piece.drift * p + piece.sway * Math.sin(p * Math.PI * 3),
        },
        { translateY: START_Y + fall * (height - START_Y * 2) },
        { rotate: `${piece.spin * p}deg` },
      ],
    };
  });
  return (
    <Animated.View
      className={cn(
        "absolute top-0 left-0 border-[1.5px] border-ink",
        piece.round ? "rounded-full" : "rounded-[3px]",
      )}
      style={[
        {
          width: piece.width,
          height: piece.height,
          backgroundColor: piece.color,
        },
        style,
      ]}
    />
  );
}

/**
 * Plays confetti bursts over every screen (mounted once, under the snackbar so it stays
 * readable): chunky outlined pieces in the goal's hue, the yellow accent and a few category
 * hues fall from above the screen for about two seconds. Never takes a tap. Skipped when the
 * system asks for reduced motion.
 */
export function ConfettiHost() {
  const burst = useConfettiStore((s) => s.burst);
  const clear = useConfettiStore((s) => s.clear);
  const reduceMotion = useReduceMotion();
  const { width, height } = useWindowDimensions();
  const scheme = useColorScheme();
  const { primary } = useThemeColors();

  const pieces = useMemo(() => {
    if (!burst) return [];
    const hues = [burst.hue, ...EXTRA_HUES.filter((h) => h !== burst.hue)];
    const colors = [
      categoryColor(burst.hue, scheme).solid,
      primary,
      ...hues.map((hue) => categoryColor(hue, scheme).solid),
    ];
    return confettiPieces(colors, width);
  }, [burst, scheme, primary, width]);

  useEffect(() => {
    if (!burst) return;
    const timer = setTimeout(() => clear(burst.id), CONFETTI_TOTAL_MS + 100);
    return () => clearTimeout(timer);
  }, [burst, clear]);

  if (!burst || reduceMotion) return null;
  return (
    <View
      key={burst.id}
      pointerEvents="none"
      className="absolute inset-0"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {pieces.map((piece) => (
        <Piece key={piece.key} piece={piece} height={height} />
      ))}
    </View>
  );
}
