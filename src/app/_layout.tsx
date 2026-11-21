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
import { SnackbarHost } from "@/components/ui/snackbar";
import { DatabaseGate } from "@/db/database-gate";
import { ThemeProvider } from "@/theme";

export default function RootLayout() {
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
                <Stack>
                  <Stack.Screen
                    name="(tabs)"
                    options={{ headerShown: false }}
                  />
                  <Stack.Screen
                    name="income"
                    options={{ headerShown: false }}
                  />
                  <Stack.Screen
                    name="category/[id]"
                    options={{ headerShown: false }}
                  />
                  <Stack.Screen
                    name="cycles"
                    options={{ headerShown: false }}
                  />
                  <Stack.Screen
                    name="settings/cycle"
                    options={{ headerShown: false }}
                  />
                  <Stack.Screen
                    name="settings/income-budget"
                    options={{ headerShown: false }}
                  />
                  <Stack.Screen
                    name="settings/categories"
                    options={{ headerShown: false }}
                  />
                  <Stack.Screen
                    name="settings/appearance"
                    options={{ headerShown: false }}
                  />
                  <Stack.Screen
                    name="settings/about"
                    options={{ headerShown: false }}
                  />
                </Stack>
              </DatabaseGate>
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
