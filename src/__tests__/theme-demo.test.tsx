import { Stack } from "expo-router";
import { renderRouter, screen } from "expo-router/testing-library";

import ThemeDemo from "@/app/dev/theme";

// The scheme each test renders in, read by React Native's useColorScheme().
let mockScheme: "light" | "dark" = "light";
jest.mock("react-native/Libraries/Utilities/useColorScheme", () => ({
  __esModule: true,
  default: () => mockScheme,
}));

// pressto's worklets don't run under reanimated's Jest mock; this test is about the tokens.
jest.mock("@/components/ui/button", () => {
  const { Pressable, Text } =
    jest.requireActual<typeof import("react-native")>("react-native");
  return {
    Button: ({
      children,
      onPress,
    }: {
      children: string;
      onPress?: () => void;
    }) => (
      <Pressable onPress={onPress}>
        <Text>{children}</Text>
      </Pressable>
    ),
  };
});

function renderDemo() {
  return renderRouter(
    { _layout: () => <Stack />, "dev/theme": ThemeDemo },
    { initialUrl: "/dev/theme" },
  );
}

describe("Theme demo", () => {
  it("renders the light tokens in light mode", async () => {
    mockScheme = "light";
    await renderDemo();
    expect(screen.getByText("Scheme · light")).toBeOnTheScreen();
    expect(screen.getByText("#F6F6F3")).toBeOnTheScreen(); // background
    expect(screen.getByText("#D9622B / #FDEEE4")).toBeOnTheScreen(); // orange category
    expect(screen.getByText("₹1,25,000.50")).toBeOnTheScreen();
  });

  it("renders the dark tokens in dark mode", async () => {
    mockScheme = "dark";
    await renderDemo();
    expect(screen.getByText("Scheme · dark")).toBeOnTheScreen();
    // background (destructive-foreground shares the value)
    expect(screen.getAllByText("#0B0B0D").length).toBeGreaterThan(0);
    expect(screen.getByText("#FF9A62 / #FF9A6224")).toBeOnTheScreen();
  });
});
