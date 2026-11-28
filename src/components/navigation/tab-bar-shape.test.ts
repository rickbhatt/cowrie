import {
  ADD_BUTTON_SIZE,
  ADD_RAISE,
  TAB_BAR_OVERHANG as EDGE,
  TAB_BAR_PADDING_TOP,
} from "./tab-bar-metrics";
import { tabBarEdgePath, tabBarFillPath } from "./tab-bar-shape";

const WIDTH = 390;
const CX = WIDTH / 2;
const HALF = ADD_BUTTON_SIZE / 2;
const BUTTON_TOP = EDGE + TAB_BAR_PADDING_TOP - ADD_RAISE;
const GAP = 5;

/** The `x,y` points the path passes through, as offsets [dx, y] from the centre. */
function points(d: string): [number, number][] {
  return [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [
    Math.round((Number(m[1]) - CX) * 100) / 100,
    Number(m[2]),
  ]);
}

describe("tabBarEdgePath", () => {
  it("is a straight line along the top edge without the notch", () => {
    expect(tabBarEdgePath(WIDTH, false)).toBe(`M0,${EDGE}H${WIDTH}`);
  });

  it("runs from the left edge to the right edge", () => {
    const pts = points(tabBarEdgePath(WIDTH, true));
    expect(pts[0]).toEqual([-CX, EDGE]);
    expect(pts.at(-1)).toEqual([CX, EDGE]);
  });

  it("is mirrored around the centre", () => {
    const pts = points(tabBarEdgePath(WIDTH, true));
    const mirrored = pts.map(([dx, y]) => [-dx + 0, y]).reverse();
    expect(mirrored).toEqual(pts);
  });

  it("follows the button's outline grown by the gap", () => {
    const pts = points(tabBarEdgePath(WIDTH, true));
    // Straight sides, the gap out from the button's sides, between its corners.
    expect(pts).toContainEqual([-(HALF + GAP), BUTTON_TOP + 18]);
    expect(pts).toContainEqual([
      -(HALF + GAP),
      BUTTON_TOP + ADD_BUTTON_SIZE - 18,
    ]);
    // A flat bottom, the gap under the button, between its corners.
    expect(pts).toContainEqual([
      -(HALF - 18),
      BUTTON_TOP + ADD_BUTTON_SIZE + GAP,
    ]);
    expect(pts).toContainEqual([HALF - 18, BUTTON_TOP + ADD_BUTTON_SIZE + GAP]);
    // Corners keep the button's radius plus the gap.
    expect(tabBarEdgePath(WIDTH, true)).toContain(`A${18 + GAP} ${18 + GAP} `);
  });

  it("leaves the flat edge just outside the notch, through a small shoulder", () => {
    const [, leave, corner] = points(tabBarEdgePath(WIDTH, true));
    expect(leave[1]).toBe(EDGE);
    expect(-leave[0]).toBeGreaterThan(HALF + GAP);
    expect(-leave[0]).toBeLessThan(HALF + GAP + 6);
    // The shoulder lands on the notch's upper corner, below the edge.
    expect(corner[1]).toBeGreaterThan(EDGE);
    expect(corner[1]).toBeLessThan(BUTTON_TOP + 18);
  });
});

describe("tabBarFillPath", () => {
  it("closes the edge down to the bottom of the bar", () => {
    expect(tabBarFillPath(WIDTH, 100, false)).toBe(
      `M0,${EDGE}H${WIDTH}V100H0Z`,
    );
    expect(tabBarFillPath(WIDTH, 100, true)).toBe(
      `${tabBarEdgePath(WIDTH, true)}V100H0Z`,
    );
  });
});
