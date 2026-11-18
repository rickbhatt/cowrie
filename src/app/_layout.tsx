import "@/global.css";

import { PortalHost } from "@rn-primitives/portal";
import { Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { PressablesConfig } from "pressto";
import { useColorScheme } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { MigrationsGate } from "@/db/migrations-gate";
import { NAV_THEME } from "@/lib/theme";

export default function RootLayout() {
  const colorScheme = useColorScheme() === "dark" ? "dark" : "light";

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={NAV_THEME[colorScheme]}>
        <PressablesConfig
          animationType="spring"
          config={{ minScale: 0.96, activeOpacity: 0.6 }}
        >
          <StatusBar style={colorScheme === "dark" ? "light" : "dark"} />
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
