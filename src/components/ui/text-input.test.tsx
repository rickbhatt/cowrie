import { act, fireEvent, render } from "@testing-library/react-native";
import { createRef } from "react";
import { TextInput as RNTextInput } from "react-native";

import { shownText } from "@/lib/native-text.testing";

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

describe("TextInput with a value", () => {
  /** Renders a field with `value`; spies on what it writes to its own native input. */
  async function setupValue(value = "", format?: (raw: string) => string) {
    const onChangeText = jest.fn();
    const writes = jest.fn();
    const setRef = (instance: TextInputRef | null) => {
      if (instance) instance.setNativeProps = writes;
    };
    const view = (v: string) => (
      <TextInput
        ref={setRef}
        value={v}
        format={format}
        onChangeText={onChangeText}
        accessibilityLabel="Field"
      />
    );
    const screen = await render(view(value));
    const input = () => screen.getByLabelText("Field");
    /** Types `raw` as native reports it: the change event (with its count), then the text. */
    const type = async (raw: string, eventCount: number) => {
      await fireEvent(input(), "change", {
        nativeEvent: { text: raw, eventCount },
      });
      await fireEvent.changeText(input(), raw);
    };
    const rerender = (v: string) => act(() => screen.rerender(view(v)));
    return { input, type, rerender, onChangeText, writes };
  }

  it("lets the native field own its text, starting from the value", async () => {
    const { input } = await setupValue("Swiggy");
    expect(input().props.value).toBeUndefined();
    expect(input().props.defaultValue).toBe("Swiggy");
  });

  it("reports what was typed without writing it back", async () => {
    const { type, onChangeText, writes } = await setupValue();
    await type("S", 1);
    await type("Sw", 2);
    expect(onChangeText).toHaveBeenLastCalledWith("Sw");
    expect(writes).not.toHaveBeenCalled();
  });

  it("leaves the field alone while the value catches up with typing", async () => {
    const { type, rerender, writes } = await setupValue();
    await type("a", 1);
    await type("ab", 2);
    await type("abc", 3);

    // The sheet re-renders late, with older text the field already moved past.
    await rerender("a");
    await rerender("ab");
    await rerender("abc");
    expect(writes).not.toHaveBeenCalled();
  });

  it("shows a value set from outside, as of the latest keystroke", async () => {
    const { input, type, rerender, writes } = await setupValue();
    await type("Swiggy", 6);
    await rerender("Swiggy");

    await rerender("");
    expect(writes).toHaveBeenLastCalledWith({
      text: "",
      mostRecentEventCount: 6,
    });
    await rerender("Big Bazaar");
    expect(shownText(input())).toBe("Big Bazaar");
    // The mount-time text never follows the value: that would be a controlled write.
    expect(input().props.defaultValue).toBe("");
  });

  it("formats as you type and reports the formatted text", async () => {
    const upper = (raw: string) => raw.toUpperCase();
    const { type, rerender, onChangeText, writes } = await setupValue(
      "",
      upper,
    );
    await type("ab", 2);
    expect(onChangeText).toHaveBeenLastCalledWith("AB");
    expect(writes).toHaveBeenLastCalledWith({
      text: "AB",
      mostRecentEventCount: 2,
    });
    writes.mockClear();
    await rerender("AB"); // the echo of the formatted text
    expect(writes).not.toHaveBeenCalled();
  });

  it("stays a plain uncontrolled input without a value", async () => {
    const onChangeText = jest.fn();
    const screen = await render(
      <TextInput onChangeText={onChangeText} accessibilityLabel="Field" />,
    );
    await fireEvent.changeText(screen.getByLabelText("Field"), "x");
    expect(onChangeText).toHaveBeenCalledWith("x");
    expect(screen.getByLabelText("Field").props.defaultValue).toBeUndefined();
  });
});
