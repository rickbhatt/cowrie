import { CATEGORY_COLORS } from "./categories";
import { paymentMethodColor } from "./payment-methods";

describe("paymentMethodColor", () => {
  it("gives each method its own hue", () => {
    expect(paymentMethodColor("bank")).toBe(CATEGORY_COLORS.amber.solid);
    expect(paymentMethodColor("upi")).toBe(CATEGORY_COLORS.violet.solid);
    expect(paymentMethodColor("card")).toBe(CATEGORY_COLORS.cyan.solid);
    expect(paymentMethodColor("cash")).toBe(CATEGORY_COLORS.teal.solid);
  });
});
