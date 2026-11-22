import { useExpenseSelectionStore } from "./expense-selection.store";

const a = { id: "a", amountPaise: 42_000 };
const b = { id: "b", amountPaise: 8_500 };
const c = { id: "c", amountPaise: 1_000 };

const store = () => useExpenseSelectionStore.getState();

beforeEach(() => store().clear());

describe("useExpenseSelectionStore", () => {
  it("toggles expenses in and out, and empties when the last one is unselected", () => {
    store().toggle(a);
    store().toggle(b);
    expect(store().selected).toEqual({ a: 42_000, b: 8_500 });
    store().toggle(a);
    expect(store().selected).toEqual({ b: 8_500 });
    store().toggle(b);
    expect(store().selected).toEqual({});
  });

  it("selects all without dropping what's already selected", () => {
    store().toggle(c);
    store().selectAll([a, b]);
    expect(Object.keys(store().selected).sort()).toEqual(["a", "b", "c"]);
  });

  it("retains only the selected expenses still listed", () => {
    store().selectAll([a, b]);
    store().retain([b, c]);
    expect(store().selected).toEqual({ b: 8_500 });
  });

  it("keeps the same state object when nothing drops out", () => {
    store().selectAll([a, b]);
    const before = store().selected;
    store().retain([a, b, c]);
    expect(store().selected).toBe(before);
  });

  it("updates a selected expense's amount if it was edited", () => {
    store().toggle(a);
    store().retain([{ id: "a", amountPaise: 50_000 }]);
    expect(store().selected).toEqual({ a: 50_000 });
  });

  it("opens the confirmation only with a selection, and closes it when the selection empties", () => {
    store().requestDelete();
    expect(store().confirming).toBe(false);
    store().toggle(a);
    store().requestDelete();
    expect(store().confirming).toBe(true);
    store().retain([]);
    expect(store().confirming).toBe(false);
    expect(store().selected).toEqual({});
  });

  it("clear ends select mode and closes the dialog", () => {
    store().toggle(a);
    store().requestDelete();
    store().clear();
    expect(store().selected).toEqual({});
    expect(store().confirming).toBe(false);
  });
});
