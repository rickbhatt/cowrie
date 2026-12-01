import type { CategoryColor, ColorScheme, CategoryTone } from "@/types";

import { COLORS } from "./colors";

/**
 * Category hues from the design canvas (NB boards). Each category owns one hue:
 * - `solid`: its tile fill, chart segment, bar and legend dot (same in both schemes);
 * - `glyph`: the icon on the solid tile, white or ink, whichever passes 4.5:1;
 * - `pastel`: the selected chip's tint in light mode.
 *
 * Keys are hue names (stored in `categories.color`), so a user-made category can pick any of
 * them. The comment on each is the default category that uses it.
 */
export const CATEGORY_COLORS = {
  orange: { solid: "#F26B2A", glyph: "#111214", pastel: "#FFD9C2" }, // Food & Dining
  teal: { solid: "#0B7A6F", glyph: "#FFFFFF", pastel: "#C4EEEA" }, // Groceries
  blue: { solid: "#2F6FE4", glyph: "#FFFFFF", pastel: "#CFE0FF" }, // Transport
  violet: { solid: "#6B46E5", glyph: "#FFFFFF", pastel: "#DDD3FF" }, // Rent
  amber: { solid: "#F2B705", glyph: "#111214", pastel: "#FFEAA6" }, // Bills & Utilities
  pink: { solid: "#E0458A", glyph: "#111214", pastel: "#FFD3E6" }, // Shopping
  cyan: { solid: "#38B6F0", glyph: "#111214", pastel: "#C7EDFA" }, // Health
  purple: { solid: "#B5179E", glyph: "#FFFFFF", pastel: "#F0D4FA" }, // Entertainment
  indigo: { solid: "#46507A", glyph: "#FFFFFF", pastel: "#DADFF7" }, // Subscriptions / Misc
} as const;

export const CATEGORY_COLOR_KEYS = Object.keys(
  CATEGORY_COLORS,
) as CategoryColor[];

export function isCategoryColor(value: string): value is CategoryColor {
  return Object.hasOwn(CATEGORY_COLORS, value);
}

/**
 * A category's tones. The hues are the same in both schemes; `scheme` only picks the neutral
 * fallback for an unknown key (e.g. a bad DB value), so it never throws.
 */
export function categoryColor(key: string, scheme: ColorScheme): CategoryTone {
  if (!isCategoryColor(key)) {
    const c = COLORS[scheme];
    return { solid: c.raised, glyph: c.mutedForeground, pastel: c.raised };
  }
  return CATEGORY_COLORS[key];
}
