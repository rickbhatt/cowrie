import { moveSlot, orderOfSlots, slotsOf } from "./sortable";

describe("sort slots", () => {
  it("numbers ids top to bottom", () => {
    expect(slotsOf(["a", "b", "c"])).toEqual({ a: 0, b: 1, c: 2 });
  });

  it("moves a row down, shifting the rows it passes up", () => {
    const slots = moveSlot(slotsOf(["a", "b", "c", "d"]), "a", 2);
    expect(orderOfSlots(slots)).toEqual(["b", "c", "a", "d"]);
  });

  it("moves a row up, shifting the rows it passes down", () => {
    const slots = moveSlot(slotsOf(["a", "b", "c", "d"]), "d", 1);
    expect(orderOfSlots(slots)).toEqual(["a", "d", "b", "c"]);
  });

  it("leaves the order alone for a move to its own slot", () => {
    const slots = moveSlot(slotsOf(["a", "b"]), "b", 1);
    expect(orderOfSlots(slots)).toEqual(["a", "b"]);
  });
});
