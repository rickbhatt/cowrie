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

/** Ledger icons offered by the design (Edit ledger → Icon grid), in its order. */
export const LEDGER_ICON_KEYS = [
  "user",
  "home",
  "plane",
  "people",
  "cart",
  "cutlery",
  "gift",
  "school",
  "work",
  "car",
  "bolt",
  "ticket",
  "game",
  "paw",
] as const;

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

/** The tables of a shared ledger, in the order the server needs them (parents first). */
export const SYNCED_TABLES = [
  "ledgers",
  "ledger_members",
  "categories",
  "cycles",
  "incomes",
  "expenses",
] as const;
