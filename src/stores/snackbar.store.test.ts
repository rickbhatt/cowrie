import { showSnackbar, useSnackbarStore } from "./snackbar.store";

const state = () => useSnackbarStore.getState();

beforeEach(() => useSnackbarStore.setState({ current: null }));

describe("snackbar store", () => {
  it("shows one snackbar at a time, the newest winning", () => {
    showSnackbar({ message: "First" });
    const id = showSnackbar({ message: "Second" });
    expect(state().current).toMatchObject({ id, message: "Second" });
  });

  it("hide(id) only hides that snackbar", () => {
    const old = showSnackbar({ message: "Old" });
    const current = showSnackbar({ message: "New" });
    state().hide(old);
    expect(state().current?.id).toBe(current);
    state().hide(current);
    expect(state().current).toBeNull();
  });

  it("runAction runs Undo once and hides", () => {
    const onAction = jest.fn();
    const id = showSnackbar({
      message: "Deleted",
      actionLabel: "Undo",
      onAction,
    });
    state().runAction(id);
    state().runAction(id);
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(state().current).toBeNull();
  });

  it("runAction ignores a snackbar that was replaced", () => {
    const onAction = jest.fn();
    const old = showSnackbar({ message: "Deleted", onAction });
    showSnackbar({ message: "Other" });
    state().runAction(old);
    expect(onAction).not.toHaveBeenCalled();
    expect(state().current?.message).toBe("Other");
  });
});
