import type { DynamicIconProps } from "@/components/dynamic-icon";
import { CATEGORY_ICON_KEYS, type CategoryIcon } from "@/domain/entries";

type IconGlyph = Pick<DynamicIconProps, "family" | "name">;

/**
 * Glyphs for the design's category icons (Manage categories → Icon grid), drawn as
 * outlined icons like the canvas. Render with `<DynamicIcon {...categoryIcon(key)} />`.
 */
export const CATEGORY_ICONS = {
  basket: { family: "Ionicons", name: "basket-outline" },
  cutlery: { family: "Ionicons", name: "restaurant-outline" },
  car: { family: "Ionicons", name: "car-outline" },
  home: { family: "Ionicons", name: "home-outline" },
  bolt: { family: "Ionicons", name: "flash-outline" },
  bag: { family: "Ionicons", name: "bag-handle-outline" },
  heart: { family: "Ionicons", name: "heart-outline" },
  play: { family: "Ionicons", name: "play-circle-outline" },
  repeat: { family: "Ionicons", name: "repeat-outline" },
  book: { family: "Ionicons", name: "book-outline" },
  gift: { family: "Ionicons", name: "gift-outline" },
  plane: { family: "Ionicons", name: "airplane-outline" },
  phone: { family: "Ionicons", name: "phone-portrait-outline" },
  paw: { family: "Ionicons", name: "paw-outline" },
  tag: { family: "Ionicons", name: "pricetag-outline" },
} as const satisfies Record<CategoryIcon, IconGlyph>;

const FALLBACK: IconGlyph = { family: "Ionicons", name: "pricetag-outline" };

export function isCategoryIcon(value: string): value is CategoryIcon {
  return (CATEGORY_ICON_KEYS as readonly string[]).includes(value);
}

/** The glyph for a stored icon key; an unknown key (e.g. a bad DB value) gets a tag. */
export function categoryIcon(key: string): IconGlyph {
  return isCategoryIcon(key) ? CATEGORY_ICONS[key] : FALLBACK;
}
