import { act, renderHook } from "@testing-library/react-native";

import { easeOutCubic, tweenValue, useReduceMotion } from "./motion";
import { useTween } from "./use-tween";

describe("easeOutCubic", () => {
  it("runs from 0 to 1, ahead of linear on the way", () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(0.5)).toBeCloseTo(0.875);
  });

  it("clamps t outside 0–1", () => {
    expect(easeOutCubic(-1)).toBe(0);
    expect(easeOutCubic(2)).toBe(1);
  });
});

describe("tweenValue", () => {
  it("moves from one value to the other", () => {
    expect(tweenValue(0, 1000, 0)).toBe(0);
    expect(tweenValue(0, 1000, 1)).toBe(1000);
    expect(tweenValue(1000, 0, 0.5)).toBeCloseTo(125);
  });

  it("handles negative targets", () => {
    expect(tweenValue(0, -400, 1)).toBe(-400);
  });
});

describe("useTween", () => {
  afterEach(() => {
    jest.mocked(useReduceMotion).mockReturnValue(true);
    jest.useRealTimers();
  });

  it("is the target straight away with reduce motion on", async () => {
    const { result, rerender } = await renderHook(
      ({ target }: { target: number }) => useTween(target),
      { initialProps: { target: 500 } },
    );
    expect(result.current).toBe(500);
    await rerender({ target: 800 });
    expect(result.current).toBe(800);
  });

  describe("with motion", () => {
    beforeEach(() => {
      jest.mocked(useReduceMotion).mockReturnValue(false);
      jest.useFakeTimers();
    });

    it("counts up from 0 to the target", async () => {
      const { result } = await renderHook(() =>
        useTween(1000, { duration: 600 }),
      );
      expect(result.current).toBe(0);
      await act(() => jest.advanceTimersByTime(300));
      expect(result.current).toBeGreaterThan(0);
      expect(result.current).toBeLessThan(1000);
      await act(() => jest.advanceTimersByTime(400));
      expect(result.current).toBe(1000);
    });

    it("starts from 0 again when the reset key changes", async () => {
      const { result, rerender } = await renderHook(
        ({ target, key }: { target: number; key: string }) =>
          useTween(target, { resetKey: key, duration: 600 }),
        { initialProps: { target: 1000, key: "a" } },
      );
      await act(() => jest.advanceTimersByTime(700));
      expect(result.current).toBe(1000);

      await rerender({ target: 2000, key: "b" });
      expect(result.current).toBe(0);
      await act(() => jest.advanceTimersByTime(700));
      expect(result.current).toBe(2000);
    });

    it("carries on from where it is when only the target changes", async () => {
      const { result, rerender } = await renderHook(
        ({ target }: { target: number }) => useTween(target, { duration: 600 }),
        { initialProps: { target: 1000 } },
      );
      await act(() => jest.advanceTimersByTime(700));
      await rerender({ target: 1200 });
      expect(result.current).toBe(1000);
      await act(() => jest.advanceTimersByTime(700));
      expect(result.current).toBe(1200);
    });
  });
});
