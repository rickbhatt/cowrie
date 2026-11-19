import "@/global.css";

import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { PortalHost } from "@rn-primitives/portal";
import { Stack } from "expo-router";
import { PressablesConfig } from "pressto";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";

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
              <SnackbarHost />
              {/* Where reusables' overlays (dialog, popover, select, ...) render. Keep last. */}
              <PortalHost />
            </BottomSheetModalProvider>
          </PressablesConfig>
        </ThemeProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}
