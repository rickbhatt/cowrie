import { render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import Home from "@/app/(tabs)/index";

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

describe("Home placeholder", () => {
  it("renders the app name", async () => {
    await render(
      <SafeAreaProvider initialMetrics={METRICS}>
        <Home />
      </SafeAreaProvider>,
    );
    expect(screen.getByText("WalletTrace")).toBeOnTheScreen();
  });
});
