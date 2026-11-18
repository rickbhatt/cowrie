import "@/global.css";

import { PortalHost } from "@rn-primitives/portal";
import { Stack } from "expo-router";
import { PressablesConfig } from "pressto";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { MigrationsGate } from "@/db/migrations-gate";
import { ThemeProvider } from "@/theme";

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <PressablesConfig
          animationType="spring"
          config={{ minScale: 0.96, activeOpacity: 0.6 }}
        >
          <MigrationsGate>
            <Stack />
          </MigrationsGate>
          {/* Where reusables' overlays (dialog, popover, select, ...) render. Keep last. */}
          <PortalHost />
        </PressablesConfig>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
