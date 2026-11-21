import { NO_FILTERS } from "@/domain/expense-list";

import { useExpenseFiltersStore } from "./expense-filters.store";

const store = () => useExpenseFiltersStore.getState();

beforeEach(() => {
  useExpenseFiltersStore.setState({
    search: "",
    filters: NO_FILTERS,
    sheet: null,
  });
});

describe("useExpenseFiltersStore", () => {
  it("toggles categories and payment methods in and out", () => {
    store().toggleCategory("food");
    store().toggleCategory("bills");
    store().togglePaymentMethod("upi");
    expect(store().filters.categoryIds).toEqual(["food", "bills"]);
    expect(store().filters.paymentMethods).toEqual(["upi"]);

    store().toggleCategory("food");
    store().togglePaymentMethod("upi");
    expect(store().filters.categoryIds).toEqual(["bills"]);
    expect(store().filters.paymentMethods).toEqual([]);
  });

  it("clears one filter and leaves the others", () => {
    store().toggleCategory("food");
    store().togglePaymentMethod("cash");
    store().setAmountRange(10_000, 50_000);

    store().clear("amount");
    expect(store().filters).toEqual({
      ...NO_FILTERS,
      categoryIds: ["food"],
      paymentMethods: ["cash"],
    });
    store().clear("category");
    expect(store().filters.categoryIds).toEqual([]);
    store().clear("payment");
    expect(store().filters).toEqual(NO_FILTERS);
  });

  it("clears the search and every filter at once", () => {
    store().setSearch("chai");
    store().toggleCategory("food");
    store().setAmountRange(null, 50_000);
    store().clearAll();
    expect(store().search).toBe("");
    expect(store().filters).toEqual(NO_FILTERS);
  });

  it("opens and closes a filter sheet", () => {
    store().openSheet("payment");
    expect(store().sheet).toBe("payment");
    store().closeSheet();
    expect(store().sheet).toBeNull();
  });
});
