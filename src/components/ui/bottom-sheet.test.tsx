import { act, render } from "@testing-library/react-native";
import { useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { Sheet, useControlledSheet } from "./bottom-sheet";

jest.mock("@gorhom/bottom-sheet", () =>
  jest.requireActual("@gorhom/bottom-sheet/mock"),
);

jest.mock("react-native-keyboard-controller", () => ({
  useKeyboardState: () => false,
}));

const { BottomSheetModal } = jest.requireMock<{
  BottomSheetModal: { prototype: { present(): void; close(): void } };
}>("@gorhom/bottom-sheet");

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

/** The hook's latest result, captured after each render. */
const props = {} as ReturnType<typeof useControlledSheet>;

function Harness({
  isOpen,
  onUserClose,
}: {
  isOpen: boolean;
  onUserClose: () => void;
}) {
  const sheet = useControlledSheet(isOpen, onUserClose);
  useEffect(() => {
    Object.assign(props, sheet);
  });
  return <Sheet {...sheet} title="Test" />;
}

async function setup(isOpen: boolean) {
  const present = jest.spyOn(BottomSheetModal.prototype, "present");
  const close = jest.spyOn(BottomSheetModal.prototype, "close");
  const onUserClose = jest.fn();
  const view = await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <Harness isOpen={isOpen} onUserClose={onUserClose} />
    </SafeAreaProvider>,
  );
  const rerender = (open: boolean) =>
    view.rerender(
      <SafeAreaProvider initialMetrics={METRICS}>
        <Harness isOpen={open} onUserClose={onUserClose} />
      </SafeAreaProvider>,
    );
  return { present, close, onUserClose, rerender };
}

afterEach(() => jest.restoreAllMocks());

describe("useControlledSheet", () => {
  it("presents when opened and closes when closed", async () => {
    const { present, close, rerender } = await setup(false);
    expect(present).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled(); // nothing to close yet

    await rerender(true);
    expect(present).toHaveBeenCalledTimes(1);

    await rerender(false);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("tells the store as soon as the user starts closing it", async () => {
    const { close, onUserClose } = await setup(true);
    await act(async () => props.onCloseStart());
    expect(onUserClose).toHaveBeenCalledTimes(1);
    expect(close).not.toHaveBeenCalled(); // already leaving
  });

  it("doesn't report a close the store asked for", async () => {
    const { onUserClose, rerender } = await setup(true);
    await rerender(false);
    await act(async () => props.onCloseStart());
    expect(onUserClose).not.toHaveBeenCalled();
  });

  it("opens straight away when reopened while closing", async () => {
    const { present, rerender } = await setup(true);
    await act(async () => props.onCloseStart());
    await rerender(false);
    await rerender(true);
    expect(present).toHaveBeenCalledTimes(2);
  });

  it("retries an open that landed just as the sheet went", async () => {
    const { present, onUserClose, rerender } = await setup(true);
    await act(async () => props.onCloseStart());
    await rerender(false);
    await rerender(true); // tapped as the close finished; gorhom drops it
    await act(async () => props.onDismiss());
    expect(present).toHaveBeenCalledTimes(3);
    expect(onUserClose).toHaveBeenCalledTimes(1); // only the user's close
  });

  it("never opens on its own long after the tap", async () => {
    const now = jest.spyOn(Date, "now").mockReturnValue(1_000);
    const { present, onUserClose, rerender } = await setup(true);
    await act(async () => props.onCloseStart());
    await rerender(false);
    await rerender(true); // an open that didn't take
    now.mockReturnValue(2_000); // the sheet only goes a second later
    await act(async () => props.onDismiss());
    expect(present).toHaveBeenCalledTimes(2);
    expect(onUserClose).toHaveBeenCalledTimes(2); // store brought back to closed
  });

  it("lets backdrop taps through whenever the store says closed", async () => {
    const { rerender } = await setup(true);
    expect(props.closing).toBe(false);
    await rerender(false); // closing, or closed
    expect(props.closing).toBe(true);
    await rerender(true); // re-opened mid-close: the backdrop catches taps again
    expect(props.closing).toBe(false);
  });
});
