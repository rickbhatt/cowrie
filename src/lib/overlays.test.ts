import { renderHook } from "@testing-library/react-native";

import { isOverlayOpen, useOverlayHold } from "./overlays";

describe("useOverlayHold", () => {
  it("counts an overlay while it's mounted", async () => {
    expect(isOverlayOpen()).toBe(false);
    const hold = await renderHook(() => useOverlayHold());
    expect(isOverlayOpen()).toBe(true);
    await hold.unmount();
    expect(isOverlayOpen()).toBe(false);
  });

  it("follows the open flag", async () => {
    const hold = await renderHook(
      ({ open }: { open: boolean }) => useOverlayHold(open),
      { initialProps: { open: false } },
    );
    expect(isOverlayOpen()).toBe(false);
    await hold.rerender({ open: true });
    expect(isOverlayOpen()).toBe(true);
    await hold.rerender({ open: false });
    expect(isOverlayOpen()).toBe(false);
  });

  it("stays open until every overlay has closed", async () => {
    const sheet = await renderHook(() => useOverlayHold());
    const dialog = await renderHook(() => useOverlayHold());
    await sheet.unmount();
    expect(isOverlayOpen()).toBe(true);
    await dialog.unmount();
    expect(isOverlayOpen()).toBe(false);
  });
});
