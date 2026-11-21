import { act, render } from "@testing-library/react-native";
import { createRef } from "react";
import { TextInput as RNTextInput } from "react-native";

import { SheetStateContext, type SheetState } from "./sheet-state";
import { TextInput, type TextInputRef } from "./text-input";

jest.mock("@gorhom/bottom-sheet", () =>
  jest.requireActual("@gorhom/bottom-sheet/mock"),
);

const CLOSED: SheetState = {
  opening: false,
  open: false,
  closing: false,
  presentation: 1,
};
const OPENING: SheetState = { ...CLOSED, opening: true };
const OPEN: SheetState = { ...OPENING, open: true };

/** Renders an input in a sheet at `state`; returns its focus mock and a way to move the sheet. */
async function setup(state: SheetState | null, autoFocus = true) {
  const ref = createRef<TextInputRef>();
  const focus = jest.fn();
  // Own mock per input: the Jest TextInput's methods are shared between instances.
  const setRef = (instance: TextInputRef | null) => {
    if (instance) instance.focus = focus;
    ref.current = instance;
  };
  const view = (s: SheetState | null) => (
    <SheetStateContext value={s}>
      <TextInput
        ref={setRef}
        autoFocus={autoFocus}
        accessibilityLabel="Field"
      />
    </SheetStateContext>
  );
  const screen = await render(view(state));
  const moveTo = async (s: SheetState) => {
    await screen.rerender(view(s));
    await act(async () => jest.runOnlyPendingTimers()); // animation frames
  };
  const nativeAutoFocus = () =>
    screen.getByLabelText("Field").props.autoFocus as boolean | undefined;
  return { focus, moveTo, nativeAutoFocus };
}

let focused: unknown = null;
beforeEach(() => {
  jest.useFakeTimers();
  focused = null;
  jest
    .spyOn(RNTextInput.State, "currentlyFocusedInput")
    .mockImplementation(() => focused as never);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe("TextInput autofocus in a sheet", () => {
  it("waits for the sheet to start opening, then focuses", async () => {
    const { focus, moveTo, nativeAutoFocus } = await setup(CLOSED);
    expect(nativeAutoFocus()).toBe(false);
    expect(focus).not.toHaveBeenCalled();

    await moveTo(OPENING);
    expect(focus).toHaveBeenCalledTimes(1);
  });

  it("focuses again once open if no field has focus", async () => {
    const { focus, moveTo } = await setup(CLOSED);
    await moveTo(OPENING);
    await moveTo(OPEN);
    expect(focus).toHaveBeenCalledTimes(2);
  });

  it("leaves focus alone once open if a field has it", async () => {
    const { focus, moveTo } = await setup(CLOSED);
    await moveTo(OPENING);
    focused = {};
    await moveTo(OPEN);
    expect(focus).toHaveBeenCalledTimes(1);
  });

  it("focuses straight away in a sheet that's already up", async () => {
    const { focus, moveTo } = await setup(OPEN);
    await moveTo(OPEN);
    expect(focus).toHaveBeenCalled();
  });

  it("never focuses while the sheet is closing", async () => {
    const { focus, moveTo } = await setup(CLOSED);
    await moveTo({ ...OPENING, closing: true });
    await moveTo({ ...OPEN, closing: true });
    expect(focus).not.toHaveBeenCalled();
  });

  it("focuses again when reopened while still closing (same input, new presentation)", async () => {
    const { focus, moveTo } = await setup(CLOSED);
    await moveTo(OPENING);
    await moveTo(OPEN);
    expect(focus).toHaveBeenCalledTimes(2);

    // Closed: the keyboard-first close took the focus; the content stays mounted.
    await moveTo({ ...OPEN, closing: true });
    expect(focus).toHaveBeenCalledTimes(2);
    // Opened again before it was gone: gorhom turns it back up without remounting.
    await moveTo({ ...OPEN, presentation: 2 });
    expect(focus).toHaveBeenCalledTimes(4); // on the way up, and settled with no focus
  });

  it("doesn't focus again within one presentation", async () => {
    const { focus, moveTo } = await setup(OPEN);
    await moveTo(OPEN);
    focus.mockClear();
    await moveTo({ ...OPEN }); // a re-render, same presentation
    expect(focus).not.toHaveBeenCalled();
  });

  it("does nothing without autoFocus", async () => {
    const { focus, moveTo } = await setup(CLOSED, false);
    await moveTo(OPENING);
    await moveTo(OPEN);
    expect(focus).not.toHaveBeenCalled();
  });

  it("uses the native autoFocus outside a sheet", async () => {
    const { nativeAutoFocus } = await setup(null);
    expect(nativeAutoFocus()).toBe(true);
  });
});
