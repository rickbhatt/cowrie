import type { CategoryIcon, PaymentMethod } from "@/types";

/** How an expense was paid. Stored lowercase; the UI shows the labels. */
export const PAYMENT_METHODS = ["upi", "cash", "card", "bank"] as const;

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  upi: "UPI",
  cash: "Cash",
  card: "Card",
  bank: "Bank",
};

export const LEDGER_ROLES = ["owner", "member"] as const;

/**
 * Category icons offered by the design (Manage categories → Icon grid), as stable keys.
 * The DB stores the key; `src/theme/category-icons.ts` maps it to a glyph.
 */
export const CATEGORY_ICON_KEYS = [
  "basket",
  "cutlery",
  "car",
  "home",
  "bolt",
  "cart",
  "medkit",
  "play",
  "repeat",
  "book",
  "gift",
  "plane",
  "phone",
  "paw",
  "cup",
  "burger",
  "drinks",
  "veggies",
  "bike",
  "fitness",
  "school",
  "wifi",
  "water",
  "game",
  "film",
  "ticket",
  "card",
  "invest",
  "bank",
  "sack",
  "emi",
  "work",
  "laptop",
  "tools",
  "smoking",
  "misc",
  // Goal-only: the goal sheet's grid has it, the category grid doesn't.
  "flag",
] as const;

/** The icon a category made with quick create (Add expense → More → New category) gets. */
export const DEFAULT_CATEGORY_ICON: CategoryIcon = "misc";
