import "@/global.css";

import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { PortalHost } from "@rn-primitives/portal";
import { Stack, useSegments } from "expo-router";
import { PressablesConfig } from "pressto";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";

import {
  TAB_BAR_OVERHANG,
  useTabBarHeight,
} from "@/components/navigation/tab-bar-metrics";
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

/** On the tabs the snackbar sits 12 above the tab bar and its raised "+" (canvas). */
function AppSnackbarHost() {
  const inTabs = useSegments()[0] === "(tabs)";
  const tabBarHeight = useTabBarHeight();
  return (
    <SnackbarHost
      bottom={inTabs ? tabBarHeight + TAB_BAR_OVERHANG + 12 : undefined}
    />
  );
}
