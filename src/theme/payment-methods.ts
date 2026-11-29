import type { ColorScheme, PaymentMethod } from "@/types";

import { CATEGORY_COLORS } from "./categories";
import { COLORS } from "./colors";

/** Cash's neutral grey (Insights payment split); not a colour token anywhere else. */
const CASH = "#7D8088";

/**
 * Each payment method's colour in the Insights payment split (NB boards: UPI = brand, i.e.
 * ink in light and off-white in dark; Card = cyan, Bank = amber, Cash = grey in both schemes).
 */
export function paymentMethodColor(
  method: PaymentMethod,
  scheme: ColorScheme,
): string {
  switch (method) {
    case "upi":
      return COLORS[scheme].brand;
    case "card":
      return CATEGORY_COLORS.cyan.solid;
    case "bank":
      return CATEGORY_COLORS.amber.solid;
    case "cash":
      return CASH;
  }
}
