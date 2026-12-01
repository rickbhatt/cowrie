import type { ColorScheme, HardShadowLevel } from "@/types";

import { COLORS } from "./colors";

/**
 * Hard offset shadows (no blur), as React Native `boxShadow` values. The same values live in
 * `global.css` as `shadow-bold`, `shadow-accent`, `shadow-hero` and `shadow-dialog` for static
 * surfaces; pressables need them in JS so the shadow can collapse while pressed.
 *
 * The colour rule lives here, not in screens: yellow surfaces (`accent`) cast `shadowAccent`
 * (ink in light, cream in dark), everything else casts `shadow` (ink in light, yellow in dark).
 */
export const HARD_SHADOW_OFFSET: Record<HardShadowLevel, number> = {
  /** Tertiary buttons. */
  subtle: 2,
  bold: 3,
  accent: 4,
  hero: 5,
  dialog: 5,
};

export function hardShadowColor(
  level: HardShadowLevel,
  scheme: ColorScheme,
): string {
  const c = COLORS[scheme];
  if (level === "accent") return c.shadowAccent;
  if (level === "hero") return c.heroShadow;
  return c.shadow;
}

/** `boxShadow` for a level, e.g. `"3px 3px 0px #111214"`. */
export function hardShadow(level: HardShadowLevel, scheme: ColorScheme): string {
  const d = HARD_SHADOW_OFFSET[level];
  return `${d}px ${d}px 0px ${hardShadowColor(level, scheme)}`;
}

/**
 * Floating menus and popovers (the ⋯ dropdowns). Light: a soft hard shadow straight down from
 * the bottom edge only, no sideways offset or blur. Dark keeps the bold level's offset shadow.
 * Their triggers (cycle switcher, filter pills) stay calm: no shadow.
 */
export function menuShadow(scheme: ColorScheme): string {
  return scheme === "light"
    ? "0px 6px 0px rgba(17,18,20,0.22)"
    : `4px 4px 0px ${COLORS.dark.shadow}`;
}
