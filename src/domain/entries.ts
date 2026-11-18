/** How an expense was paid. Stored lowercase; the UI shows the labels. */
export const PAYMENT_METHODS = ["upi", "cash", "card", "bank"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  upi: "UPI",
  cash: "Cash",
  card: "Card",
  bank: "Bank",
};

/** A cycle's income is the sum of its salary and additional entries. */
export const INCOME_TYPES = ["salary", "additional"] as const;
export type IncomeType = (typeof INCOME_TYPES)[number];

export const INCOME_TYPE_LABELS: Record<IncomeType, string> = {
  salary: "Salary",
  additional: "Additional",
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
  "bag",
  "heart",
  "play",
  "repeat",
  "book",
  "gift",
  "plane",
  "phone",
  "paw",
] as const;
export type CategoryIcon = (typeof CATEGORY_ICON_KEYS)[number];
