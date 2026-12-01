import { NO_FILTERS } from "@/domain/expense-list";

import { useExpenseFiltersStore } from "./expense-filters.store";

const store = () => useExpenseFiltersStore.getState();

beforeEach(() => {
  useExpenseFiltersStore.setState({
    search: "",
    filters: NO_FILTERS,
    draft: NO_FILTERS,
    sheet: null,
  });
});

describe("useExpenseFiltersStore", () => {
  it("toggles categories and payment methods in and out of the draft", () => {
    store().toggleCategory("food");
    store().toggleCategory("bills");
    store().togglePaymentMethod("upi");
    expect(store().draft.categoryIds).toEqual(["food", "bills"]);
    expect(store().draft.paymentMethods).toEqual(["upi"]);

    store().toggleCategory("food");
    store().togglePaymentMethod("upi");
    expect(store().draft.categoryIds).toEqual(["bills"]);
    expect(store().draft.paymentMethods).toEqual([]);
    expect(store().filters).toEqual(NO_FILTERS);
  });

  it("applies the draft only when asked, and closes the sheet", () => {
    store().openSheet("category");
    store().toggleCategory("food");
    store().setAmountRange(10_000, null);
    expect(store().filters).toEqual(NO_FILTERS);

    store().apply();
    expect(store().filters).toEqual({
      ...NO_FILTERS,
      categoryIds: ["food"],
      minPaise: 10_000,
    });
    expect(store().sheet).toBeNull();
  });

  it("starts the draft from the applied filters and drops it on close", () => {
    store().toggleCategory("food");
    store().apply();

    store().openSheet("category");
    expect(store().draft.categoryIds).toEqual(["food"]);
    store().toggleCategory("bills");
    store().closeSheet();
    expect(store().filters.categoryIds).toEqual(["food"]);

    store().openSheet("category");
    expect(store().draft.categoryIds).toEqual(["food"]);
  });

  it("clears one filter in the draft or in the applied filters", () => {
    store().toggleCategory("food");
    store().togglePaymentMethod("cash");
    store().setAmountRange(10_000, 50_000);

    store().clearDraft("amount");
    expect(store().draft).toEqual({
      ...NO_FILTERS,
      categoryIds: ["food"],
      paymentMethods: ["cash"],
    });
    store().apply();

    store().clear("category");
    expect(store().filters.categoryIds).toEqual([]);
    store().clear("payment");
    expect(store().filters).toEqual(NO_FILTERS);
  });

  it("clears the search and every filter at once", () => {
    store().setSearch("chai");
    store().toggleCategory("food");
    store().setAmountRange(null, 50_000);
    store().apply();
    store().clearAll();
    expect(store().search).toBe("");
    expect(store().filters).toEqual(NO_FILTERS);
    expect(store().draft).toEqual(NO_FILTERS);
  });

  it("opens and closes a filter sheet", () => {
    store().openSheet("payment");
    expect(store().sheet).toBe("payment");
    store().closeSheet();
    expect(store().sheet).toBeNull();
  });
});
