/** The canvas swatch: a 32 pt dot. */
export const SWATCH_MAX = 32;
/**
 * The least space between two dots: about what the canvas leaves on a 390 pt screen, so the
 * picked one's ring (5 pt outside it) still clears its neighbour.
 */
export const SWATCH_MIN_GAP = 6;
/** The ring's reach past the dot; the row is padded by this much. */
export const SWATCH_RING = 5;
const TARGET = 44;

/**
 * Sizes a row of `count` colour dots spread across `rowWidth` (the row's full width, ring
 * padding included): 32 pt where they fit with `SWATCH_MIN_GAP` between them, smaller on
 * narrow screens. The touch area grows past each dot to 44 pt tall and as wide as half the
 * gap on each side allows, so neighbours never overlap.
 */
export function swatchLayout(rowWidth: number, count: number) {
  const inner = Math.max(0, rowWidth - SWATCH_RING * 2);
  const fit = Math.floor((inner - SWATCH_MIN_GAP * (count - 1)) / count);
  const size = Math.max(16, Math.min(SWATCH_MAX, fit));
  const gap = count > 1 ? (inner - size * count) / (count - 1) : 0;
  const side = Math.max(0, Math.floor(gap / 2));
  const vertical = Math.ceil((TARGET - size) / 2);
  return {
    size,
    hitSlop: { top: vertical, bottom: vertical, left: side, right: side },
  };
}
