import { fireEvent, render, screen } from "@testing-library/react-native";
import { PortalHost } from "@rn-primitives/portal";
import { SafeAreaProvider } from "react-native-safe-area-context";

import CategorySettings from "@/app/settings/categories";
import { addExpense, getCategory, getExpense, listCategories } from "@/data";
import { setupData } from "@/data/test-utils";
import { useSnackbarStore } from "@/stores/snackbar.store";

jest.mock("expo-router", () => ({
  useRouter: () => ({ canGoBack: () => true, back: jest.fn() }),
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

jest.mock("pressto", () => {
  const { Pressable } =
    jest.requireActual<typeof import("react-native")>("react-native");
  const Plain = (props: Record<string, unknown>) => <Pressable {...props} />;
  return {
    PressableScale: Plain,
    PressableOpacity: Plain,
    createAnimatedPressable: () => Plain,
  };
});

jest.mock("react-native-gesture-handler", () => ({
  ScrollView:
    jest.requireActual<typeof import("react-native")>("react-native")
      .ScrollView,
  GestureDetector: ({ children }: { children: React.ReactNode }) => children,
  usePanGesture: () => ({}),
}));

jest.mock("@/lib/haptics", () => ({ triggerHaptic: jest.fn() }));

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

async function renderScreen() {
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <CategorySettings />
      <PortalHost />
    </SafeAreaProvider>,
  );
}

const names = () => listCategories().map((c) => c.name);

beforeEach(() => {
  useSnackbarStore.setState({ current: null });
});

describe("Manage categories", () => {
  it("adds a category with a name, icon and colour", async () => {
    await setupData();
    await renderScreen();
    await fireEvent.press(screen.getByLabelText("Add category"));
    expect(screen.getByText("New category")).toBeTruthy();
    // No Hide or Delete for a category that doesn't exist yet.
    expect(screen.queryByLabelText("Hide category")).toBeNull();
    expect(screen.queryByLabelText("Delete category")).toBeNull();

    // Blank: Save does nothing.
    await fireEvent.press(screen.getByText("Add category"));
    expect(names()).not.toContain("Pets");

    await fireEvent.changeText(screen.getByLabelText("Category name"), "Pets");
    await fireEvent.press(screen.getByLabelText("Paw"));
    await fireEvent.press(screen.getByLabelText("Teal"));
    await fireEvent.press(screen.getByText("Add category"));

    const pets = listCategories().at(-1)!;
    expect(pets).toMatchObject({ name: "Pets", icon: "paw", color: "teal" });
    expect(useSnackbarStore.getState().current?.message).toBe("Pets added");
    // The sheet closing over the saved name doesn't call it a duplicate of itself.
    expect(screen.queryByText("You already have Pets")).toBeNull();
  });

  it("won't save a name another category has", async () => {
    await setupData();
    await renderScreen();
    await fireEvent.press(screen.getByLabelText("Add category"));
    await fireEvent.changeText(
      screen.getByLabelText("Category name"),
      " groceries",
    );
    expect(screen.getByText("You already have Groceries")).toBeTruthy();
    await fireEvent.press(screen.getByText("Add category"));
    expect(names().filter((n) => n === "Groceries")).toHaveLength(1);
  });

  it("edits and hides a category", async () => {
    await setupData();
    const groceries = listCategories().find((c) => c.name === "Groceries")!;
    addExpense({
      amountPaise: 10_000,
      date: "2026-11-02",
      categoryId: groceries.id,
      paymentMethod: "upi",
    });
    await renderScreen();
    await fireEvent.press(screen.getByLabelText("Edit Groceries"));
    expect(screen.getByText("Edit category")).toBeTruthy();

    await fireEvent.changeText(
      screen.getByLabelText("Category name"),
      "Kirana",
    );
    await fireEvent(screen.getByLabelText("Hide category"), "press");
    await fireEvent.press(screen.getByText("Save"));

    expect(getCategory(groceries.id)).toMatchObject({
      name: "Kirana",
      isHidden: true,
    });
    expect(screen.getByText("Hidden from the add sheet")).toBeTruthy();
  });

  it("deletes a category in use after confirming, keeping its expenses", async () => {
    await setupData();
    const rent = listCategories().find((c) => c.name === "Rent")!;
    const expenseId = addExpense({
      amountPaise: 1_500_000,
      date: "2026-11-01",
      categoryId: rent.id,
      paymentMethod: "bank",
    });
    await renderScreen();
    await fireEvent.press(screen.getByLabelText("Edit Rent"));
    await fireEvent.press(screen.getByLabelText("Delete category"));

    // Nothing is deleted until the dialog is confirmed.
    expect(screen.getByText("Delete Rent?")).toBeTruthy();
    expect(names()).toContain("Rent");
    await fireEvent.press(screen.getByText("Delete"));

    expect(names()).not.toContain("Rent");
    expect(getExpense(expenseId)).toMatchObject({
      deletedAt: null,
      category: { name: "Rent" },
    });
    const snackbar = useSnackbarStore.getState().current!;
    expect(snackbar.message).toBe("Rent deleted");
    expect(snackbar.actionLabel).toBeUndefined();
  });

  it("moves a row with the screen-reader actions", async () => {
    await setupData();
    const [first, second] = names();
    await renderScreen();
    await fireEvent(
      screen.getByLabelText(`Reorder ${first}`),
      "accessibilityAction",
      { nativeEvent: { actionName: "increment" } },
    );
    expect(names().slice(0, 2)).toEqual([second, first]);
  });
});
