import { COLORS, type ColorScheme } from "./colors";

/**
 * Category hues from the design canvas. Each category owns one hue, used for its icon tile,
 * chart segment and chips. Light mode: `base` on a `soft` tint. Dark mode: the brighter `dark`
 * tone, with the tile filled by that tone at 14% alpha.
 *
 * Keys are hue names (stored in `categories.color`), so a user-made category can pick any of
 * them. The comment on each is the default category that uses it.
 */
export const CATEGORY_COLORS = {
  orange: { base: "#D9622B", dark: "#FF9A62", soft: "#FDEEE4" }, // Food & Dining
  teal: { base: "#0F7F7F", dark: "#3CCFCF", soft: "#DFF3F3" }, // Groceries
  blue: { base: "#2F6FE4", dark: "#6E9BFF", soft: "#E5EDFC" }, // Transport
  violet: { base: "#6E4FE8", dark: "#A28CFF", soft: "#EEE9FE" }, // Rent
  amber: { base: "#A87F00", dark: "#F2C94C", soft: "#FBF3D9" }, // Bills & Utilities
  pink: { base: "#D23F80", dark: "#FF7FB6", soft: "#FCE6EF" }, // Shopping
  cyan: { base: "#0C87B0", dark: "#4FC3EA", soft: "#E0F3FA" }, // Health
  purple: { base: "#A43FC6", dark: "#D88CF2", soft: "#F6E7FB" }, // Entertainment
  indigo: { base: "#4F5AA6", dark: "#9AA4F0", soft: "#E8EAF6" }, // Subscriptions
} as const;

export type CategoryColor = keyof typeof CATEGORY_COLORS;

export const CATEGORY_COLOR_KEYS = Object.keys(
  CATEGORY_COLORS,
) as CategoryColor[];

/** 14% alpha, as an 8-digit hex suffix. */
const DARK_SOFT_ALPHA = "24";

export function isCategoryColor(value: string): value is CategoryColor {
  return Object.hasOwn(CATEGORY_COLORS, value);
}

/**
 * The foreground (icon, chart segment) and soft tile colour for a category in a scheme.
 * An unknown key (e.g. a bad DB value) falls back to neutral tokens instead of throwing.
 */
export function categoryColor(
  key: string,
  scheme: ColorScheme,
): { fg: string; soft: string } {
  if (!isCategoryColor(key)) {
    return { fg: COLORS[scheme].mutedForeground, soft: COLORS[scheme].raised };
  }
  const hue = CATEGORY_COLORS[key];
  return scheme === "dark"
    ? { fg: hue.dark, soft: hue.dark + DARK_SOFT_ALPHA }
    : { fg: hue.base, soft: hue.soft };
}
