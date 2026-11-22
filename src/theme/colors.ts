/**
 * Colour tokens from the design canvas (Components.dc.html, plus the dark values used by the
 * TabBar and Home boards). This is the JS copy for places that can't take a className
 * (navigation theme, status bar, SVG charts, native props). `src/global.css` holds the same
 * values as CSS variables for NativeWind; `tokens.test.ts` fails if the two drift.
 *
 * Naming: the reusables/shadcn names (background, card, primary, muted, accent, ...) are kept so
 * reusables components pick up the design. Note that shadcn's `accent` is a neutral highlight
 * surface (= the design's "raised"); the design's purple "accent" is `brand` here.
 *
 * Semantic colours carry meaning only: success = saved / on track, warning = approaching budget,
 * destructive = over budget or destructive. Dark mode lifts surfaces by elevation
 * (background → card → raised), it never inverts.
 */
export const COLORS = {
  light: {
    background: "#F6F6F3",
    foreground: "#111214",
    card: "#FFFFFF",
    cardForeground: "#111214",
    popover: "#FFFFFF",
    popoverForeground: "#111214",
    /** Solid button fill (Save, centre Add). */
    primary: "#4B3FE0",
    primaryForeground: "#FFFFFF",
    secondary: "#F2F1ED",
    secondaryForeground: "#111214",
    muted: "#F2F1ED",
    /** Secondary text ("text-2"). */
    mutedForeground: "#5E6066",
    accent: "#F2F1ED",
    accentForeground: "#111214",
    destructive: "#C93636",
    /** Label on a solid destructive button (not on the canvas; dark mode needs dark text for contrast). */
    destructiveForeground: "#FFFFFF",
    border: "#E7E6E1",
    input: "#E7E6E1",
    ring: "#4B3FE0",

    /** Raised surface / keys / neutral buttons. */
    raised: "#F2F1ED",
    /** Tertiary marks: elapsed-time tick, inactive dots. Not for text. */
    faint: "#9A9CA2",
    /** Progress and bar tracks. */
    track: "#EFEEEA",
    /** Accent fills: progress, chart bars, selection. */
    brand: "#4B3FE0",
    brandSoft: "#EEEBFF",
    /** Links and active tab. */
    brandText: "#4B3FE0",
    /** Text on brand-soft (tonal button), pressed primary. */
    brandStrong: "#3A2FC4",
    success: "#12805C",
    successSoft: "#E3F4EC",
    warning: "#A35F00",
    warningSoft: "#FDF0DC",
    /** Text on warning-soft. */
    warningStrong: "#8A5000",
    destructiveSoft: "#FCE6E6",
    /** Text on destructive-soft badges. */
    destructiveStrong: "#B02E2E",
    /** Solid (the canvas has it translucent; changed 2026-11-20 for legibility). */
    tabBar: "#FFFFFF",
    tabBarBorder: "#1112140F",
    tabInactive: "#6A6C72",
    /** Glow under the centre Add button. */
    fabGlow: "#4B3FE08C",

    /** Search field and the Appearance segmented control (sits on the background). */
    field: "#ECEBE6",
    /** Selected segment in a segmented control. */
    segmentOn: "#FFFFFF",
    /** Bottom sheet grab handle. */
    grabber: "#D6D5D0",
    /** Dim layer behind sheets and dialogs. */
    scrim: "#11121452",
    /** Snackbar surface, text, icon and action (dark in both schemes). */
    snackbar: "#1C1C21",
    snackbarForeground: "#F4F4F6",
    snackbarMuted: "#A3A5AD",
    snackbarAction: "#A7A1FF",
    /** Snackbar tones (same in both schemes, the surface is dark): icon, countdown, badge. */
    snackbarSuccess: "#3DD68C",
    snackbarSuccessSoft: "#3DD68C29",
    snackbarError: "#FF7A7A",
    snackbarErrorSoft: "#FF7A7A29",
    snackbarInfoSoft: "#A7A1FF29",

    /** Dashed placeholder borders (no-income cards), empty "—%". */
    borderStrong: "#CFCEC8",
    /** Muted amounts: ₹0, "—" when there's no income. */
    subtle: "#6A6C72",
    /** Brand-tinted outline (empty-state illustration). */
    brandLine: "#D9D5FF",
  },
  dark: {
    background: "#0B0B0D",
    foreground: "#F4F4F6",
    card: "#151518",
    cardForeground: "#F4F4F6",
    popover: "#1F1F25",
    popoverForeground: "#F4F4F6",
    primary: "#5B50F0",
    primaryForeground: "#FFFFFF",
    secondary: "#1F1F25",
    secondaryForeground: "#F4F4F6",
    muted: "#1F1F25",
    mutedForeground: "#A3A5AD",
    accent: "#1F1F25",
    accentForeground: "#F4F4F6",
    destructive: "#FF7A7A",
    destructiveForeground: "#0B0B0D",
    border: "#24242A",
    input: "#24242A",
    ring: "#8B83FF",

    raised: "#1F1F25",
    faint: "#6E7078",
    track: "#24242A",
    brand: "#8B83FF",
    brandSoft: "#25233F",
    brandText: "#A7A1FF",
    brandStrong: "#A7A1FF",
    success: "#3DD68C",
    successSoft: "#3DD68C24",
    warning: "#F5B23D",
    warningSoft: "#F5B23D24",
    warningStrong: "#F5B23D",
    destructiveSoft: "#FF7A7A24",
    destructiveStrong: "#FF7A7A",
    tabBar: "#141417",
    tabBarBorder: "#FFFFFF12",
    tabInactive: "#8E9099",
    fabGlow: "#5B50F0B3",

    field: "#1B1B20",
    segmentOn: "#2C2C34",
    grabber: "#3A3A42",
    scrim: "#0000008C",
    /** Not on the canvas in dark: one elevation step above the popover. */
    snackbar: "#2A2A31",
    snackbarForeground: "#F4F4F6",
    snackbarMuted: "#A3A5AD",
    snackbarAction: "#A7A1FF",
    /** Snackbar tones (same in both schemes, the surface is dark): icon, countdown, badge. */
    snackbarSuccess: "#3DD68C",
    snackbarSuccessSoft: "#3DD68C29",
    snackbarError: "#FF7A7A",
    snackbarErrorSoft: "#FF7A7A29",
    snackbarInfoSoft: "#A7A1FF29",

    borderStrong: "#3A3A42",
    subtle: "#8E9099",
    brandLine: "#3B3670",
  },
} as const satisfies Record<"light" | "dark", Record<string, string>>;

export type ColorScheme = keyof typeof COLORS;
export type ColorToken = keyof (typeof COLORS)["light"];
export type ThemeColors = Record<ColorToken, string>;
