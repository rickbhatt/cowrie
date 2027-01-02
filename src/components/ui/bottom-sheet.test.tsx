import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { useEffect } from "react";
import { BackHandler } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { closeSheets } from "@/stores/open-sheets.store";

import { Sheet, useControlledSheet } from "./bottom-sheet";
import { useSheetState } from "./sheet-state";

// Sheet scrolls its content with gesture-handler's ScrollView, whose UI runtime doesn't exist
// under Jest.
jest.mock("react-native-gesture-handler", () => ({
  ScrollView:
    jest.requireActual<typeof import("react-native")>("react-native")
      .ScrollView,
}));

jest.mock("@gorhom/bottom-sheet", () =>
  jest.requireActual("@gorhom/bottom-sheet/mock"),
);

jest.mock("react-native-keyboard-controller", () => ({
  useKeyboardState: () => false,
  KeyboardController: {
    isVisible: () => false,
    dismiss: () => Promise.resolve(),
  },
}));

const { KeyboardController } = jest.requireMock<{
  KeyboardController: { isVisible(): boolean; dismiss(): Promise<void> };
}>("react-native-keyboard-controller");

const { BottomSheetModal } = jest.requireMock<{
  BottomSheetModal: {
    prototype: {
      props: { onAnimate(from: number, to: number): void };
      present(): void;
      close(): void;
      render(): unknown;
    };
  };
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

  describe("reopened once the sheet is sliding out", () => {
    it("waits until it's gone, then opens a fresh one", async () => {
      const { present, onUserClose, rerender } = await setup(true);
      await act(async () => props.onCloseStart());
      await rerender(false);
      await act(async () => props.onSlideOut());
      await rerender(true);
      expect(present).toHaveBeenCalledTimes(1); // not turned back mid-close
      expect(props.closing).toBe(true); // its old content stays closing

      await act(async () => props.onDismiss());
      expect(present).toHaveBeenCalledTimes(2);
      expect(props.closing).toBe(false);
      expect(onUserClose).toHaveBeenCalledTimes(1); // only the user's close
    });

    it("opens even when the slide out outlasts the retry window", async () => {
      const now = jest.spyOn(Date, "now").mockReturnValue(1_000);
      const { present, rerender } = await setup(true);
      await act(async () => props.onCloseStart());
      await rerender(false);
      await act(async () => props.onSlideOut());
      await rerender(true);
      now.mockReturnValue(2_000);
      await act(async () => props.onDismiss());
      expect(present).toHaveBeenCalledTimes(2);
    });

    it("stays closed if closed again before it's gone", async () => {
      const { present, rerender } = await setup(true);
      await act(async () => props.onCloseStart());
      await rerender(false);
      await act(async () => props.onSlideOut());
      await rerender(true);
      await rerender(false);
      await act(async () => props.onDismiss());
      expect(present).toHaveBeenCalledTimes(1);
    });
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

  describe("with the keyboard up", () => {
    /** The keyboard is up; returns a function that lets it finish hiding. */
    function keyboardUp() {
      let hidden = () => {};
      jest.spyOn(KeyboardController, "isVisible").mockReturnValue(true);
      const dismiss = jest
        .spyOn(KeyboardController, "dismiss")
        .mockImplementation(
          () => new Promise<void>((resolve) => (hidden = resolve)),
        );
      return { dismiss, hide: () => act(async () => hidden()) };
    }

    it("closes the keyboard first, then the sheet", async () => {
      const { close, rerender } = await setup(true);
      const { dismiss, hide } = keyboardUp();

      await rerender(false);
      expect(dismiss).toHaveBeenCalledTimes(1);
      expect(close).not.toHaveBeenCalled();
      await hide();
      expect(close).toHaveBeenCalledTimes(1);
    });

    // The backdrop calls the same close (gorhom's mock doesn't render backdrops).
    it("does the same from the close button", async () => {
      const { close, onUserClose } = await setup(true);
      const { hide } = keyboardUp();

      await fireEvent.press(screen.getByLabelText("Close"));
      expect(onUserClose).toHaveBeenCalledTimes(1); // the store hears at once
      expect(close).not.toHaveBeenCalled();
      await hide();
      expect(close).toHaveBeenCalledTimes(1);
    });

    it("stays open when reopened before the keyboard has gone", async () => {
      const { close, rerender } = await setup(true);
      const { hide } = keyboardUp();

      await rerender(false);
      await rerender(true);
      await hide();
      expect(close).not.toHaveBeenCalled();
    });

    it("closes anyway if the keyboard never reports hiding", async () => {
      jest.useFakeTimers();
      try {
        const { close, rerender } = await setup(true);
        keyboardUp();

        await rerender(false);
        expect(close).not.toHaveBeenCalled();
        await act(async () => jest.advanceTimersByTime(600));
        expect(close).toHaveBeenCalledTimes(1);
      } finally {
        jest.useRealTimers();
      }
    });
  });

  it("counts a new presentation when reopened, including mid-close", async () => {
    const seen: number[] = [];
    function Probe() {
      const state = useSheetState();
      useEffect(() => {
        if (state) seen.push(state.presentation);
      });
      return null;
    }
    function ProbeHarness({ isOpen }: { isOpen: boolean }) {
      const sheet = useControlledSheet(isOpen, () => {});
      return (
        <Sheet {...sheet} title="Test">
          <Probe />
        </Sheet>
      );
    }
    const wrap = (open: boolean) => (
      <SafeAreaProvider initialMetrics={METRICS}>
        <ProbeHarness isOpen={open} />
      </SafeAreaProvider>
    );
    const view = await render(wrap(true));
    const first = seen.at(-1)!;
    await view.rerender(wrap(false)); // closing; content still mounted
    expect(seen.at(-1)).toBe(first);
    await view.rerender(wrap(true)); // reopened before it was gone
    expect(seen.at(-1)).toBe(first + 1);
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

describe("closeSheets", () => {
  /** Shows a sheet and has gorhom report that it came up. */
  async function openSheet(dismissible: boolean) {
    const rendered = jest.spyOn(BottomSheetModal.prototype, "render");
    const onCloseStart = jest.fn();
    await render(
      <SafeAreaProvider initialMetrics={METRICS}>
        <Sheet
          ref={{ current: null }}
          title="Test"
          dismissible={dismissible}
          onCloseStart={onCloseStart}
        />
      </SafeAreaProvider>,
    );
    const comeUp = () =>
      act(async () => rendered.mock.contexts.at(-1)?.props.onAnimate(-1, 0));
    return { onCloseStart, comeUp };
  }

  it("closes an open sheet, once", async () => {
    const { onCloseStart, comeUp } = await openSheet(true);
    await act(async () => closeSheets());
    expect(onCloseStart).not.toHaveBeenCalled(); // not up yet
    await comeUp();
    await act(async () => closeSheets());
    await act(async () => closeSheets());
    expect(onCloseStart).toHaveBeenCalledTimes(1);
  });

  it("leaves a sheet that only its own actions close", async () => {
    const { onCloseStart, comeUp } = await openSheet(false);
    await comeUp();
    await act(async () => closeSheets());
    expect(onCloseStart).not.toHaveBeenCalled();
  });
});

describe("Sheet: Android back", () => {
  /** Captures the sheet's back listener; returns a press of the back button. */
  function spyOnBack() {
    type Listener = Parameters<typeof BackHandler.addEventListener>[1];
    const listeners: Listener[] = [];
    const remove = jest.fn();
    jest
      .spyOn(BackHandler, "addEventListener")
      .mockImplementation((_event, listener) => {
        listeners.push(listener);
        return { remove };
      });
    // Android calls the newest listener first and stops at one that returns true.
    const pressBack = () =>
      act(async () => {
        const event = {} as Parameters<Listener>[0];
        [...listeners].reverse().some((listener) => listener(event) === true);
      });
    return { pressBack, remove, listeners };
  }

  it("closes the sheet like its close button, and doesn't reach the screen", async () => {
    const { pressBack, listeners } = spyOnBack();
    const screenBack = jest.fn(() => true);
    listeners.push(screenBack); // the navigator's, registered first
    const { close, onUserClose } = await setup(true);

    await pressBack();
    expect(onUserClose).toHaveBeenCalledTimes(1);
    expect(close).toHaveBeenCalledTimes(1);
    expect(screenBack).not.toHaveBeenCalled();
  });

  it("steps back out of a second step instead of closing", async () => {
    const { pressBack } = spyOnBack();
    const close = jest.spyOn(BottomSheetModal.prototype, "close");
    const onBack = jest.fn();
    await render(
      <SafeAreaProvider initialMetrics={METRICS}>
        <Sheet ref={{ current: null }} title="All categories" onBack={onBack} />
      </SafeAreaProvider>,
    );
    expect(screen.getByLabelText("Back")).toBeTruthy();

    await pressBack();
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(close).not.toHaveBeenCalled();
  });

  it("lets back through to the screen while the sheet is closing", async () => {
    const { pressBack, listeners } = spyOnBack();
    const screenBack = jest.fn(() => true);
    listeners.push(screenBack);
    const { onUserClose, rerender } = await setup(true);

    await pressBack(); // closes the sheet
    expect(onUserClose).toHaveBeenCalledTimes(1);
    await rerender(false); // the store is closed; the sheet is sliding away

    await pressBack(); // goes back on the screen
    expect(screenBack).toHaveBeenCalledTimes(1);
    expect(onUserClose).toHaveBeenCalledTimes(1);
  });

  it("lets back through once its close button is pressed (no store)", async () => {
    const { pressBack, listeners } = spyOnBack();
    const screenBack = jest.fn(() => true);
    listeners.push(screenBack);
    await render(
      <SafeAreaProvider initialMetrics={METRICS}>
        <Sheet ref={{ current: null }} title="Test" />
      </SafeAreaProvider>,
    );

    await fireEvent.press(screen.getByLabelText("Close"));
    await pressBack();
    expect(screenBack).toHaveBeenCalledTimes(1);
  });

  it("stops listening once the sheet's content unmounts", async () => {
    const { remove } = spyOnBack();
    const view = await render(
      <SafeAreaProvider initialMetrics={METRICS}>
        <Sheet ref={{ current: null }} title="Test" />
      </SafeAreaProvider>,
    );
    await view.unmount();
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
