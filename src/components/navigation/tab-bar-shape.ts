import {
  ADD_BUTTON_SIZE,
  ADD_RAISE,
  TAB_BAR_OVERHANG,
  TAB_BAR_PADDING_TOP,
} from "./tab-bar-metrics";

/** Even clearance between the "+" and the notch carved around it. */
const NOTCH_GAP = 5;
/** Radius of the rounded shoulders where the notch meets the flat edge. */
const SHOULDER_RADIUS = 4;
/** Corner radius of the "+" (`rounded-stat`). */
const BUTTON_RADIUS = 18;

const round = (n: number) => Math.round(n * 100) / 100;

/**
 * The bar's top edge, left to right, with a notch carved around the raised "+". The notch
 * is the button's own outline grown by `NOTCH_GAP` (same shape, corner radius + gap), so
 * the gap is even all the way round below the edge; small rounded shoulders join it to the
 * flat edge. Coordinates are in the tab bar's outer view (its top edge sits
 * `TAB_BAR_OVERHANG` down), with the button centred at `width / 2`. Points are written
 * `x,y`.
 */
export function tabBarEdgePath(width: number, notched: boolean) {
  const e = TAB_BAR_OVERHANG;
  if (!notched) return `M0,${e}H${round(width)}`;

  const top = e + TAB_BAR_PADDING_TOP - ADD_RAISE;
  const half = ADD_BUTTON_SIZE / 2;
  const r = BUTTON_RADIUS + NOTCH_GAP; // the notch's corner radius
  const side = half + NOTCH_GAP; // its sides, from the centre
  const cornerX = half - BUTTON_RADIUS; // corner centres, from the centre
  const upperY = top + BUTTON_RADIUS; // upper corner centres
  const lowerY = top + ADD_BUTTON_SIZE - BUTTON_RADIUS; // lower corner centres
  const bottom = top + ADD_BUTTON_SIZE + NOTCH_GAP;

  // Shoulder: a circle of SHOULDER_RADIUS resting under the edge and touching the
  // notch's upper corner from outside. `sx` is where it leaves the edge, (px, py) where
  // it meets the corner (offsets from the centre, left side).
  const s = SHOULDER_RADIUS;
  const reach = r + s;
  const dy = e + s - upperY;
  const sx = cornerX + Math.sqrt(reach * reach - dy * dy);
  const px = cornerX + ((sx - cornerX) * r) / reach;
  const py = upperY + (dy * r) / reach;

  const cx = width / 2;
  const pt = (dx: number, y: number) => `${round(cx + dx)},${round(y)}`;
  return [
    `M0,${e}`,
    `L${pt(-sx, e)}`,
    // Left: shoulder, upper corner, side, lower corner.
    `A${s} ${s} 0 0 1 ${pt(-px, py)}`,
    `A${r} ${r} 0 0 0 ${pt(-side, upperY)}`,
    `L${pt(-side, lowerY)}`,
    `A${r} ${r} 0 0 0 ${pt(-cornerX, bottom)}`,
    // Under the button, then the right side mirrored back up.
    `L${pt(cornerX, bottom)}`,
    `A${r} ${r} 0 0 0 ${pt(side, lowerY)}`,
    `L${pt(side, upperY)}`,
    `A${r} ${r} 0 0 0 ${pt(px, py)}`,
    `A${s} ${s} 0 0 1 ${pt(sx, e)}`,
    `L${round(width)},${e}`,
  ].join("");
}

/** The bar's filled shape: its (notched) top edge, closed down to the bottom of `height`. */
export function tabBarFillPath(
  width: number,
  height: number,
  notched: boolean,
) {
  return `${tabBarEdgePath(width, notched)}V${round(height)}H0Z`;
}
