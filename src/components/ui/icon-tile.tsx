import { View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import { cn } from "@/lib/utils";
import { categoryIcon, ledgerIcon, useCategoryColor } from "@/theme";
import type { DynamicIconProps, IconTileSize } from "@/types";

export const SIZES = {
  /** A ledger's card before joining it: 64, r20, 32 px glyph. */
  xl: { box: "size-16 rounded-[20px]", icon: 32 },
  /** Category drill-down header: 52, r17, 26 px glyph. */
  lg: { box: "size-[52px] rounded-[17px]", icon: 26 },
  /** Category sheet header, beside the name field: 48, r16, 24 px glyph. */
  field: { box: "size-12 rounded-button", icon: 24 },
  /** List rows: 40, r13, 20 px glyph. */
  md: { box: "size-10 rounded-tile", icon: 20 },
  /** Manage categories and Settings rows: 36, r11, 18 px glyph. */
  row: { box: "size-9 rounded-[11px]", icon: 18 },
  /** Top categories, chips, menus: 32, r10, 18 px glyph. */
  sm: { box: "size-8 rounded-[10px]", icon: 18 },
  /** Home's ledger pill: 30, r10, 16 px glyph. */
  pill: { box: "size-[30px] rounded-[10px]", icon: 16 },
  /** The add sheets' ledger chip: 26, r8, 14 px glyph. */
  chip: { box: "size-[26px] rounded-lg", icon: 14 },
} as const;

/**
 * A rounded tile holding a line icon. Give it a category's `color` and `icon` keys (as stored
 * in `categories`) or any glyph plus tile/icon classes.
 */
export function IconTile({
  glyph,
  size = "md",
  className,
  iconClassName,
  tileColor,
  iconColor,
}: {
  glyph: Pick<DynamicIconProps, "family" | "name">;
  size?: IconTileSize;
  /** Tile classes, e.g. `bg-success-soft`. */
  className?: string;
  /** Icon classes, e.g. `text-success`. */
  iconClassName?: string;
  /** Raw colours, for category hues that aren't classes. */
  tileColor?: string;
  iconColor?: string;
}) {
  const s = SIZES[size];
  return (
    <View
      className={cn("shrink-0 items-center justify-center", s.box, className)}
      style={tileColor ? { backgroundColor: tileColor } : undefined}
    >
      <DynamicIcon
        {...(glyph as DynamicIconProps)}
        size={s.icon}
        color={iconColor}
        className={iconClassName}
      />
    </View>
  );
}

/** A category's tile: the hue's solid tone, its glyph colour, and a 1.5 px ink outline. */
export function CategoryTile({
  color,
  icon,
  size,
  className,
}: {
  /** Hue key from `categories.color`. */
  color: string;
  /** Icon key from `categories.icon`. */
  icon: string;
  size?: IconTileSize;
  className?: string;
}) {
  const { solid, glyph } = useCategoryColor(color);
  return (
    <IconTile
      glyph={categoryIcon(icon)}
      size={size}
      tileColor={solid}
      iconColor={glyph}
      className={cn("border-[1.5px] border-ink", className)}
    />
  );
}

/** A ledger's tile, like a category's, with the ledger icons. */
export function LedgerTile({
  color,
  icon,
  size,
}: {
  /** Hue key from `ledgers.color`. */
  color: string;
  /** Icon key from `ledgers.icon`. */
  icon: string;
  size?: IconTileSize;
}) {
  const { solid, glyph } = useCategoryColor(color);
  return (
    <IconTile
      glyph={ledgerIcon(icon)}
      size={size}
      tileColor={solid}
      iconColor={glyph}
      className="border-[1.5px] border-ink"
    />
  );
}
