import { useEffect, useRef, useState } from "react";

import { COUNT_UP_MS, tweenValue, useReduceMotion } from "./motion";

/**
 * A number that glides to `target` (ease-out, `duration` ms) for JS-drawn motion: summary
 * amounts counting up, donut arcs. It starts from 0 when the component mounts and again
 * whenever `resetKey` changes (e.g. switching cycles); any other change of `target` carries
 * on from wherever it is. With reduce motion on it is always `target`.
 */
export function useTween(
  target: number,
  {
    resetKey,
    duration = COUNT_UP_MS,
  }: { resetKey?: string; duration?: number } = {},
): number {
  const reduce = useReduceMotion();
  const [value, setValue] = useState(0);
  // A new key shows 0 straight away, so the old cycle's number never flashes first.
  const [shownKey, setShownKey] = useState(resetKey);
  if (shownKey !== resetKey) {
    setShownKey(resetKey);
    setValue(0);
  }
  /** The value on screen, to carry on from when the target changes mid-way. */
  const current = useRef(0);
  const lastKey = useRef(resetKey);

  useEffect(() => {
    if (reduce) return;
    const from = lastKey.current === resetKey ? current.current : 0;
    lastKey.current = resetKey;
    if (from === target) {
      current.current = target;
      return;
    }
    let startedAt: number | null = null;
    let frame = requestAnimationFrame(function step(now) {
      startedAt ??= now;
      const t = duration > 0 ? (now - startedAt) / duration : 1;
      const next = t >= 1 ? target : tweenValue(from, target, t);
      current.current = next;
      setValue(next);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [target, resetKey, duration, reduce]);

  return reduce ? target : value;
}
