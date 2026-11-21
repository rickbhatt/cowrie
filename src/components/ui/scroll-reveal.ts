import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
} from "react-native";

/** How much of an item must be on screen before it counts as seen. */
const SEEN_SHARE = 0.49;

type Box = { top: number; height: number };

/**
 * Whether an item (its top and height inside the scroll content) has come far enough into
 * the visible area: `share` of it above the bottom edge. `visibleHeight` is the part of the
 * viewport that isn't covered (by the tab bar, say).
 */
export function isRevealed(
  item: Box,
  scrollY: number,
  visibleHeight: number,
  share = SEEN_SHARE,
): boolean {
  if (visibleHeight <= 0 || item.height <= 0) return false;
  return item.top + item.height * share <= scrollY + visibleHeight;
}

type Seen = { round: string; keys: ReadonlySet<string> };

/**
 * Tells which items of a ScrollView have been scrolled into view, so motion below the fold
 * (donut sweep, trend lines) plays when it's seen rather than while it's off screen.
 *
 * - `bottomInset`: how much of the viewport's bottom is covered (the tab bar).
 * - `active`: false while the screen is in the background; nothing is marked seen then.
 * - `resetKey`: a new value forgets what was seen (e.g. coming back to the tab, another
 *   cycle), so the motion plays again. Charts can take it as their own reset key.
 *
 * Spread `scrollProps` on the ScrollView, put `track(key)` as `onLayout` on each item (a direct
 * child of the content container), and read `seen(key)`.
 */
export function useScrollReveal({
  bottomInset = 0,
  active = true,
  resetKey = "",
}: { bottomInset?: number; active?: boolean; resetKey?: string } = {}) {
  const [seen, setSeen] = useState<Seen>({ round: resetKey, keys: new Set() });
  const items = useRef(new Map<string, Box>());
  const view = useRef({ y: 0, height: 0 });
  const latest = useRef({ bottomInset, active, resetKey });
  useEffect(() => {
    latest.current = { bottomInset, active, resetKey };
  });

  const check = useCallback(() => {
    const { bottomInset: inset, active: on, resetKey: round } = latest.current;
    if (!on) return;
    const { y, height } = view.current;
    const visible = [...items.current]
      .filter(([, box]) => isRevealed(box, y, height - inset))
      .map(([key]) => key);
    setSeen((prev) => {
      const kept = prev.round === round ? prev.keys : new Set<string>();
      if (visible.every((key) => kept.has(key)) && prev.round === round) {
        return prev;
      }
      return { round, keys: new Set([...kept, ...visible]) };
    });
  }, []);

  // A new round, or the screen coming to the front: whatever is already on screen plays now.
  useEffect(() => {
    if (!active) return;
    const frame = requestAnimationFrame(check);
    return () => cancelAnimationFrame(frame);
  }, [active, resetKey, bottomInset, check]);

  const scrollProps = useMemo(
    () => ({
      scrollEventThrottle: 100,
      onLayout: (e: LayoutChangeEvent) => {
        view.current.height = e.nativeEvent.layout.height;
        check();
      },
      onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        view.current.y = e.nativeEvent.contentOffset.y;
        check();
      },
    }),
    [check],
  );

  const track = useCallback(
    (key: string) => (e: LayoutChangeEvent) => {
      const { y, height } = e.nativeEvent.layout;
      items.current.set(key, { top: y, height });
      check();
    },
    [check],
  );

  return {
    scrollProps,
    track,
    seen: (key: string) =>
      active && seen.round === resetKey && seen.keys.has(key),
  };
}
