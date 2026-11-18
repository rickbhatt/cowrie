/**
 * Type scale from the design canvas, as NativeWind classes for `<Text variant="...">`.
 * Manrope throughout (set as `font-sans`); amounts use tabular figures.
 */
export const TYPE_SCALE = {
  /** 56 / ExtraBold / -2.5, e.g. "40%" on the Home summary card. */
  hero: "text-[56px] leading-[53px] tracking-[-2.5px] font-extrabold tabular-nums",
  /** 48 / ExtraBold / -2, the amount field in Add Expense. */
  amountXl:
    "text-[48px] leading-[53px] tracking-[-2px] font-extrabold tabular-nums",
  /** 30 / ExtraBold / -0.8, screen titles. */
  title: "text-[30px] leading-[36px] tracking-[-0.8px] font-extrabold",
  /** 18 / ExtraBold / -0.4, amounts on stat cards (canvas allows 18–24; size up with text-*). */
  amount: "text-lg tracking-[-0.4px] font-extrabold tabular-nums",
  /** 16 / ExtraBold, section headings. */
  section: "text-base font-extrabold",
  /** 15 / Bold, list row titles and body. */
  body: "text-[15px] font-bold",
  /** 12 / SemiBold, row meta and captions (canvas allows 12–13). */
  caption: "text-xs font-semibold text-muted-foreground",
} as const;

export type TypeScaleVariant = keyof typeof TYPE_SCALE;
