import type { PaymentMethod } from "@/types";

import { CATEGORY_COLORS } from "./categories";

/**
 * Each payment method's colour in the Insights payment split, from the category hues so all
 * four read as colours (same in both schemes): Bank = amber, UPI = violet, Card = cyan,
 * Cash = teal.
 */
export function paymentMethodColor(method: PaymentMethod): string {
  switch (method) {
    case "bank":
      return CATEGORY_COLORS.amber.solid;
    case "upi":
      return CATEGORY_COLORS.violet.solid;
    case "card":
      return CATEGORY_COLORS.cyan.solid;
    case "cash":
      return CATEGORY_COLORS.teal.solid;
  }
}
