import type { DynamicIconProps, LedgerIcon } from "@/types";

import { CATEGORY_ICONS } from "./category-icons";

type IconGlyph = Pick<DynamicIconProps, "family" | "name">;

/** The two ledger icons that aren't category icons too. */
const OWN_ICONS: Readonly<Record<string, IconGlyph>> = {
  user: { family: "Ionicons", name: "person-outline" },
  people: { family: "Ionicons", name: "people-outline" },
} satisfies Partial<Record<LedgerIcon, IconGlyph>>;

/** The glyph for a stored `ledgers.icon` key; an unknown key gets Personal's. */
export function ledgerIcon(key: string): IconGlyph {
  if (Object.hasOwn(OWN_ICONS, key)) return OWN_ICONS[key];
  const shared: Readonly<Record<string, IconGlyph>> = CATEGORY_ICONS;
  return Object.hasOwn(shared, key) ? shared[key] : OWN_ICONS.user;
}
