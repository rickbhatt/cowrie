import type { PaymentMethod } from "@/domain/entries";

import { CATEGORY_COLORS } from "./categories";
import { COLORS, type ColorScheme } from "./colors";

/** Cash's neutral grey (Insights payment split); not a colour token anywhere else. */
const CASH = { light: "#7D8088", dark: "#A3A5AD" } as const;

/**
 * Each payment method's colour in the Insights payment split (canvas: UPI = brand,
 * Card = cyan, Bank = amber, Cash = grey).
 */
export function paymentMethodColor(
  method: PaymentMethod,
  scheme: ColorScheme,
): string {
  const tone = scheme === "dark" ? "dark" : "base";
  switch (method) {
    case "upi":
      return COLORS[scheme].brand;
    case "card":
      return CATEGORY_COLORS.cyan[tone];
    case "bank":
      return CATEGORY_COLORS.amber[tone];
    case "cash":
      return CASH[scheme];
  }
}
