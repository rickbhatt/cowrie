import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { createRef } from "react";

import { AmountInput } from "./amount-input";
import type { TextInputRef } from "./text-input";

jest.mock("@gorhom/bottom-sheet", () =>
  jest.requireActual("@gorhom/bottom-sheet/mock"),
);

/** Renders the field with `value` and spies on what it writes to the native input. */
async function setup(value = "") {
  const ref = createRef<TextInputRef>();
  const onChangeValue = jest.fn();
  const view = (v: string) => (
    <AmountInput
      ref={ref}
      value={v}
      autoFocus={false}
      onChangeValue={onChangeValue}
    />
  );
  await render(view(value));
  const setNativeProps = jest.fn();
  ref.current!.setNativeProps = setNativeProps;
  const input = () => screen.getByLabelText("Amount");
  /** Types `raw` as native reports it: the change event (with its count), then the text. */
  const type = async (raw: string, eventCount: number) => {
    await fireEvent(input(), "change", {
      nativeEvent: { text: raw, eventCount },
    });
    await fireEvent.changeText(input(), raw);
  };
  const rerender = (v: string) => act(() => screen.rerender(view(v)));
  /** The hidden copy that gives the field its width. */
  const sizer = () =>
    screen.getByTestId("amount-sizer", { includeHiddenElements: true });
  return { input, type, rerender, sizer, onChangeValue, setNativeProps };
}

describe("AmountInput", () => {
  it("is a real decimal-pad input that starts from its value", async () => {
    const { input } = await setup("2,340");
    expect(input().props.defaultValue).toBe("2,340");
    expect(input().props.placeholder).toBe("0");
    expect(input().props.keyboardType).toBe("decimal-pad");
    expect(input().props.value).toBeUndefined();
  });

  it("reports text and paise, and writes commas as of the keystroke", async () => {
    const { type, onChangeValue, setNativeProps } = await setup();

    await type("125", 3);
    expect(onChangeValue).toHaveBeenLastCalledWith("125", 12_500);
    expect(setNativeProps).not.toHaveBeenCalled();

    await type("125000.5", 8);
    expect(onChangeValue).toHaveBeenLastCalledWith("1,25,000.5", 12_500_050);
    expect(setNativeProps).toHaveBeenCalledWith({
      text: "1,25,000.5",
      mostRecentEventCount: 8,
    });
  });

  it("leaves the field alone while the value catches up with typing", async () => {
    const { type, rerender, setNativeProps } = await setup();
    await type("1", 1);
    await type("15", 2);
    await type("155", 3);

    // The sheet re-renders late, with older text the field already moved past.
    await rerender("1");
    await rerender("15");
    await rerender("155");
    expect(setNativeProps).not.toHaveBeenCalled();
  });

  it("shows a value set from outside (cleared after saving, or loaded)", async () => {
    const { input, type, rerender, setNativeProps } = await setup();
    await type("420", 3);
    await rerender("420");

    await rerender("");
    expect(setNativeProps).toHaveBeenLastCalledWith({
      text: "",
      mostRecentEventCount: 3,
    });
    // The mount-time text never follows the value: that would be a controlled write.
    expect(input().props.defaultValue).toBe("");
    await rerender("2,340");
    expect(setNativeProps).toHaveBeenLastCalledWith({
      text: "2,340",
      mostRecentEventCount: 3,
    });
    expect(input().props.defaultValue).toBe("");
  });

  it("sizes the field from what it shows, keystroke by keystroke", async () => {
    const { type, sizer } = await setup();
    expect(sizer()).toHaveTextContent("0");

    await type("2", 1);
    expect(sizer()).toHaveTextContent("2");
    await type("2980", 4);
    // The grouped text the field shows, not the raw keystrokes.
    expect(sizer()).toHaveTextContent("2,980");
  });

  it("resizes when the value is set from outside, back to the placeholder when cleared", async () => {
    const { type, rerender, sizer } = await setup();
    await type("125000", 6);
    await rerender("1,25,000");
    expect(sizer()).toHaveTextContent("1,25,000");

    await rerender("");
    expect(sizer()).toHaveTextContent("0");
    await rerender("2,340");
    expect(sizer()).toHaveTextContent("2,340");
  });

  it("starts at the width of the value it's loaded with", async () => {
    const { sizer } = await setup("45,000");
    expect(sizer()).toHaveTextContent("45,000");
  });
});
