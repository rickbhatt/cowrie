/** How an expense was paid. Stored lowercase; the UI shows the labels. */
export const PAYMENT_METHODS = ["upi", "cash", "card", "bank"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  upi: "UPI",
  cash: "Cash",
  card: "Card",
  bank: "Bank",
};

export const LEDGER_ROLES = ["owner", "member"] as const;
export type LedgerRole = (typeof LEDGER_ROLES)[number];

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
] as const;
export type CategoryIcon = (typeof CATEGORY_ICON_KEYS)[number];

/** The icon a category made with quick create (Add expense → More → New category) gets. */
export const DEFAULT_CATEGORY_ICON: CategoryIcon = "misc";
