/**
 * Colour tokens from the design canvas ("Cowrie · Soft neo-brutalism", the NB boards). This is
 * the JS copy for places that can't take a className (navigation theme, status bar, SVG charts,
 * hard shadows, native props). `src/global.css` holds the same values as CSS variables for
 * NativeWind; `tokens.test.ts` fails if the two drift.
 *
 * Naming: the reusables/shadcn names (background, card, primary, muted, accent, ...) are kept so
 * reusables components pick up the design. shadcn's `accent` is a neutral highlight surface
 * (= the design's "raised"); the design's yellow accent is `primary`.
 *
 * The look: cream paper, ink outlines, one yellow accent. Yellow (`primary`) only ever means
 * "the main action / the current selection", and anything yellow takes ink text and an ink
 * border (`onAccent`) in both schemes. `ink` is the outline of everything else (off-white in
 * dark). Hard shadows (no blur) use `shadow` on non-yellow surfaces and `shadowAccent` on
 * yellow ones; see `hard-shadow.ts`.
 *
 * Semantic colours carry meaning only: success = saved / on track, warning = approaching budget,
 * destructive = over budget or destructive.
 */
export const COLORS = {
  light: {
    background: "#FAF6EE",
    foreground: "#111214",
    card: "#FFFFFF",
    cardForeground: "#111214",
    popover: "#FFFFFF",
    popoverForeground: "#111214",
    /** The yellow accent: primary buttons, the centre Add, the current selection. */
    primary: "#FFD23F",
    primaryForeground: "#111214",
    secondary: "#F3EEE3",
    secondaryForeground: "#111214",
    muted: "#F3EEE3",
    /** Secondary text ("text-2"). Darker than the canvas's #55524A, by choice. */
    mutedForeground: "#2B2925",
    /** Input placeholders: lighter than secondary text so an empty field never looks filled. */
    placeholder: "#55524A",
    accent: "#F3EEE3",
    accentForeground: "#111214",
    destructive: "#B02E2E",
    /** Label on a solid destructive button. */
    destructiveForeground: "#FFFFFF",
    /** Outlines (calm, bold and hero surfaces): ink. */
    border: "#111214",
    input: "#111214",
    ring: "#111214",

    /** Ink: outlines and the hard-shadow colour on non-yellow surfaces. */
    ink: "#111214",
    /** Text and outline on anything with a yellow fill (both schemes). */
    onAccent: "#111214",
    /** Hairline between rows inside one card. */
    hairline: "#E9E2D3",
    /** Raised surface: fields in sheets, neutral keys, close buttons. */
    raised: "#F3EEE3",
    /** Tertiary marks: elapsed-time tick, chevrons, inactive dots. Not for body text. */
    faint: "#8F8A7E",
    /** Progress and bar tracks. */
    track: "#EFE9DC",
    /** Ink accents: progress fills, chart bars and lines. */
    brand: "#111214",
    brandSoft: "#FFF1B8",
    /** Links. */
    brandText: "#111214",
    /** Text on brand-soft, secondary button labels. */
    brandStrong: "#111214",
    success: "#12805C",
    successSoft: "#DDF3E8",
    warning: "#8A5000",
    warningSoft: "#FCE3B6",
    /** Text on warning-soft. */
    warningStrong: "#8A5000",
    destructiveSoft: "#FCE6E6",
    /** Text on destructive-soft badges. */
    destructiveStrong: "#B02E2E",
    tabBar: "#FFFFFF",
    tabBarBorder: "#111214",
    tabInactive: "#55524A",

    /** Search field and other standalone inputs. */
    field: "#FFFFFF",
    /** Selected segment in a segmented control. */
    segmentOn: "#FFD23F",
    /** Bottom sheet surface. */
    sheet: "#FAF6EE",
    /** Bottom sheet grab handle. */
    grabber: "#111214",
    /** Dim layer behind sheets and dialogs. */
    scrim: "#11121461",
    /** Hard shadow under non-yellow bold/hero surfaces. */
    shadow: "#111214",
    /** Hard shadow under yellow surfaces (primary buttons, the centre Add). */
    shadowAccent: "#111214",
    /** Home "Spent of income" card: fill, outline and shadow. */
    heroBg: "#FFD23F",
    heroLine: "#111214",
    heroShadow: "#111214",
    /** Secondary text inside the hero card (light: near-black on yellow). */
    heroForeground: "#2B2925",
    /** Primary button on a yellow surface (the hero card): mint, so yellow never sits on yellow. */
    primaryOnAccent: "#BFEFD4",
    /** Secondary button fill. */
    lilac: "#DDD3FF",
    /** Status pill on the hero card ("Not enough data yet"): fill and label. */
    statusPill: "#FFFFFFA6",
    statusPillForeground: "#2B2925",
    /** Track of the small progress bars (Top categories, cycle rows): darker than `track`. */
    trackStrong: "#D3C9B4",
    /** Disabled button (any kind): fill, label, outline. */
    disabled: "#F3E7B8",
    disabledForeground: "#6F6A5E",
    disabledBorder: "#1112144D",
    /** Disabled secondary button fill ("Save & add another"). */
    tonalDisabled: "#FBF6E4",
    /** Switch thumb. */
    knob: "#FFFFFF",
    /** Selected row in select mode. */
    selectedRow: "#FFF1B8",

    /** Snackbar surface, text, icon and action. */
    snackbar: "#111214",
    snackbarForeground: "#F4F4F6",
    snackbarMuted: "#A3A5AD",
    snackbarAction: "#FFD23F",
    /** Snackbar tones: icon, countdown, badge. */
    snackbarSuccess: "#3DD68C",
    snackbarSuccessSoft: "#3DD68C29",
    snackbarError: "#FF7A7A",
    snackbarErrorSoft: "#FF7A7A29",
    snackbarInfoSoft: "#FFD23F29",

    /** Dashed placeholder borders (no-income cards), empty "—%". */
    borderStrong: "#111214",
    /** Muted amounts: ₹0, "—" when there's no income. */
    subtle: "#6F6A5E",
    /** Outline of the empty-state illustration. */
    brandLine: "#111214",
  },
  dark: {
    background: "#121110",
    foreground: "#F4F1EA",
    card: "#1C1B19",
    cardForeground: "#F4F1EA",
    popover: "#1C1B19",
    popoverForeground: "#F4F1EA",
    primary: "#FFD23F",
    primaryForeground: "#111214",
    secondary: "#262420",
    secondaryForeground: "#F4F1EA",
    muted: "#262420",
    mutedForeground: "#B8B2A6",
    placeholder: "#B8B2A6",
    accent: "#262420",
    accentForeground: "#F4F1EA",
    destructive: "#FF7A7A",
    destructiveForeground: "#121110",
    border: "#E8E3D8",
    input: "#E8E3D8",
    ring: "#FFD23F",

    ink: "#E8E3D8",
    onAccent: "#111214",
    hairline: "#2E2B27",
    raised: "#262420",
    faint: "#8A847A",
    track: "#2E2B27",
    brand: "#F4F1EA",
    brandSoft: "#3A3218",
    brandText: "#FFD23F",
    brandStrong: "#F4F1EA",
    success: "#3DD68C",
    successSoft: "#3DD68C29",
    warning: "#F5B23D",
    warningSoft: "#F5B23D29",
    warningStrong: "#F5B23D",
    destructiveSoft: "#FF7A7A29",
    destructiveStrong: "#FF8F8F",
    tabBar: "#1C1B19",
    tabBarBorder: "#E8E3D8",
    tabInactive: "#B8B2A6",

    field: "#1C1B19",
    segmentOn: "#FFD23F",
    sheet: "#171614",
    grabber: "#E8E3D8",
    scrim: "#0000009E",
    shadow: "#FFD23F",
    shadowAccent: "#F4F1EA",
    heroBg: "#1C1B19",
    heroLine: "#FFD23F",
    heroShadow: "#FFD23F",
    heroForeground: "#F4F1EA",
    primaryOnAccent: "#FFD23F",
    lilac: "#1C1B19",
    statusPill: "#262420",
    statusPillForeground: "#B8B2A6",
    trackStrong: "#2E2B27",
    disabled: "#2A2722",
    disabledForeground: "#8A847A",
    disabledBorder: "#E8E3D840",
    tonalDisabled: "#221F1B",
    knob: "#F4F1EA",
    selectedRow: "#FFD23F24",

    snackbar: "#F4F1EA",
    snackbarForeground: "#121110",
    snackbarMuted: "#55524A",
    snackbarAction: "#6B4E00",
    snackbarSuccess: "#12805C",
    snackbarSuccessSoft: "#12805C29",
    snackbarError: "#B02E2E",
    snackbarErrorSoft: "#B02E2E29",
    snackbarInfoSoft: "#6B4E0029",

    borderStrong: "#E8E3D8",
    subtle: "#9A9488",
    brandLine: "#E8E3D8",
  },
} as const satisfies Record<"light" | "dark", Record<string, string>>;
