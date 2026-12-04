import "@/lib/silence-logs";
import "@/global.css";

import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { PortalHost } from "@rn-primitives/portal";
import { Stack, useSegments } from "expo-router";
import { PressablesConfig } from "pressto";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  TAB_BAR_OVERHANG,
  useTabBarHeight,
} from "@/components/navigation/tab-bar-metrics";
import { ADD_INCOME_BAR_HEIGHT } from "@/components/income/income-list";
import { ConfettiHost } from "@/components/ui/confetti";
import { SnackbarHost } from "@/components/ui/snackbar";
import { useNeedsFirstCycle } from "@/data";
import { DatabaseGate } from "@/db/database-gate";
import { useNotificationRouting } from "@/lib/notifications";
import { initSentry, wrapRoot } from "@/lib/sentry";
import { ThemeProvider, useThemeColors } from "@/theme";

initSentry();

export default wrapRoot(RootLayout);

function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardProvider>
        <ThemeProvider>
          <PressablesConfig
            animationType="spring"
            config={{ minScale: 0.96, activeOpacity: 0.6 }}
          >
            <BottomSheetModalProvider>
              <DatabaseGate>
                <AppStack />
              </DatabaseGate>
              <ConfettiHost />
              <AppSnackbarHost />
            </BottomSheetModalProvider>
            {/*
              Where reusables' overlays (dialog, popover, select, ...) render. Outside the
              sheet provider, whose sheets draw after its children: a dialog opened from a
              sheet (Delete in Edit expense) must sit above it. Keep last.
            */}
            <PortalHost />
          </PressablesConfig>
        </ThemeProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}

const HIDDEN_HEADER = { headerShown: false } as const;

/**
 * The app's screens. On a fresh install there's no cycle yet, so the only screen is the
 * first-cycle picker; once it creates the cycle the guard flips and the router moves on to
 * the tabs. Declare every new route in one of the groups: an undeclared route isn't
 * guarded, and on a fresh install the router could open it in place of first-cycle.
 * A tapped notification opens its route once the tabs are available.
 */
function AppStack() {
  const needsFirstCycle = useNeedsFirstCycle();
  const colors = useThemeColors();
  useNotificationRouting(!needsFirstCycle);
  return (
    <Stack
      screenOptions={{
        // Paints behind every screen, so transitions don't flash the navigator's own colour.
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Protected guard={needsFirstCycle}>
        <Stack.Screen name="first-cycle" options={HIDDEN_HEADER} />
      </Stack.Protected>
      <Stack.Protected guard={!needsFirstCycle}>
        <Stack.Screen name="(tabs)" options={HIDDEN_HEADER} />
        <Stack.Screen name="income" options={HIDDEN_HEADER} />
        <Stack.Screen name="category/[id]" options={HIDDEN_HEADER} />
        <Stack.Screen name="cycles" options={HIDDEN_HEADER} />
        <Stack.Screen name="goals/index" options={HIDDEN_HEADER} />
        <Stack.Screen name="goals/[id]" options={HIDDEN_HEADER} />
        <Stack.Screen name="settings/cycle" options={HIDDEN_HEADER} />
        <Stack.Screen name="settings/income-budget" options={HIDDEN_HEADER} />
        <Stack.Screen name="settings/categories" options={HIDDEN_HEADER} />
        <Stack.Screen name="settings/appearance" options={HIDDEN_HEADER} />
        <Stack.Screen name="settings/backup" options={HIDDEN_HEADER} />
        <Stack.Screen name="settings/account" options={HIDDEN_HEADER} />
        <Stack.Screen name="settings/find-backup" options={HIDDEN_HEADER} />
        <Stack.Screen name="settings/restore" options={HIDDEN_HEADER} />
        <Stack.Screen name="settings/about" options={HIDDEN_HEADER} />
      </Stack.Protected>
    </Stack>
  );
}

/**
 * On the tabs the snackbar sits 12 above the tab bar and its raised "+" (canvas); on Income,
 * 12 above the pinned Add income bar.
 */
function AppSnackbarHost() {
  const screen = useSegments()[0];
  const tabBarHeight = useTabBarHeight();
  const insets = useSafeAreaInsets();
  const bottom =
    screen === "(tabs)"
      ? tabBarHeight + TAB_BAR_OVERHANG + 12
      : screen === "income"
        ? insets.bottom + ADD_INCOME_BAR_HEIGHT + 12
        : undefined;
  return <SnackbarHost bottom={bottom} />;
}
