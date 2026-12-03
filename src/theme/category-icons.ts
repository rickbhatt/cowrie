import { CATEGORY_ICON_KEYS } from "@/domain/entries";
import type { CategoryIcon, DynamicIconProps } from "@/types";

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
  cart: { family: "Ionicons", name: "cart-outline" },
  medkit: { family: "Ionicons", name: "medkit-outline" },
  play: { family: "Ionicons", name: "play-circle-outline" },
  repeat: { family: "Ionicons", name: "repeat-outline" },
  book: { family: "Ionicons", name: "book-outline" },
  gift: { family: "Ionicons", name: "gift-outline" },
  plane: { family: "Ionicons", name: "airplane-outline" },
  phone: { family: "Ionicons", name: "phone-portrait-outline" },
  paw: { family: "Ionicons", name: "paw-outline" },
  cup: { family: "Ionicons", name: "cafe-outline" },
  burger: { family: "Ionicons", name: "fast-food-outline" },
  drinks: { family: "Ionicons", name: "wine-outline" },
  veggies: { family: "Ionicons", name: "nutrition-outline" },
  bike: { family: "Ionicons", name: "bicycle-outline" },
  fitness: { family: "Ionicons", name: "barbell-outline" },
  school: { family: "Ionicons", name: "school-outline" },
  wifi: { family: "Ionicons", name: "wifi-outline" },
  water: { family: "Ionicons", name: "water-outline" },
  game: { family: "Ionicons", name: "game-controller-outline" },
  film: { family: "Ionicons", name: "film-outline" },
  ticket: { family: "Ionicons", name: "ticket-outline" },
  card: { family: "Ionicons", name: "card-outline" },
  invest: { family: "Ionicons", name: "trending-up-outline" },
  bank: { family: "MaterialCommunityIcons", name: "bank-outline" },
  sack: { family: "MaterialCommunityIcons", name: "sack-outline" },
  emi: { family: "MaterialCommunityIcons", name: "cash-clock" },
  work: { family: "Ionicons", name: "briefcase-outline" },
  laptop: { family: "Ionicons", name: "laptop-outline" },
  tools: { family: "Ionicons", name: "construct-outline" },
  // Ionicons has no cigarette.
  smoking: { family: "MaterialCommunityIcons", name: "smoking" },
  misc: { family: "Ionicons", name: "shapes-outline" },
  flag: { family: "Ionicons", name: "flag-outline" },
} as const satisfies Record<CategoryIcon, IconGlyph>;

const FALLBACK: IconGlyph = CATEGORY_ICONS.misc;

export function isCategoryIcon(value: string): value is CategoryIcon {
  return (CATEGORY_ICON_KEYS as readonly string[]).includes(value);
}

/** The glyph for a stored icon key; an unknown key (e.g. a bad DB value) gets Misc. */
export function categoryIcon(key: string): IconGlyph {
  return isCategoryIcon(key) ? CATEGORY_ICONS[key] : FALLBACK;
}
