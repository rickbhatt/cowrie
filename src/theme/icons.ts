import type { DynamicIconProps } from "@/components/dynamic-icon";

type IconGlyph = Pick<DynamicIconProps, "family" | "name">;

/**
 * The app's line icons (rounded, outlined, like the canvas's 1.8-stroke set), by role, so
 * screens say `<DynamicIcon {...ICONS.close} />` instead of picking a family and glyph each time.
 * Category glyphs live in `category-icons.ts`.
 */
export const ICONS = {
  add: { family: "Ionicons", name: "add" },
  back: { family: "Ionicons", name: "chevron-back" },
  calendar: { family: "Ionicons", name: "calendar-clear-outline" },
  check: { family: "Ionicons", name: "checkmark" },
  chevronDown: { family: "Ionicons", name: "chevron-down" },
  chevronRight: { family: "Ionicons", name: "chevron-forward" },
  close: { family: "Ionicons", name: "close" },
  delete: { family: "Ionicons", name: "trash-outline" },
  expenses: { family: "Ionicons", name: "receipt-outline" },
  home: { family: "Ionicons", name: "home-outline" },
  income: { family: "Ionicons", name: "wallet-outline" },
  more: { family: "Ionicons", name: "ellipsis-horizontal" },
  insights: { family: "Ionicons", name: "bar-chart-outline" },
  note: { family: "Ionicons", name: "pencil-outline" },
  receipt: { family: "Ionicons", name: "receipt-outline" },
  refresh: { family: "Ionicons", name: "refresh-outline" },
  search: { family: "Ionicons", name: "search-outline" },
  settings: { family: "Ionicons", name: "settings-outline" },
} as const satisfies Record<string, IconGlyph>;

export type AppIcon = keyof typeof ICONS;
