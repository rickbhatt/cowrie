import "@/lib/silence-logs";
import "@/global.css";

import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { PortalHost } from "@rn-primitives/portal";
import { useSegments } from "expo-router";
import { PressablesConfig } from "pressto";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HelpSheet } from "@/components/help/help-sheet";
import { ShakeForHelp } from "@/components/help/shake-for-help";
import {
  TAB_BAR_OVERHANG,
  useTabBarHeight,
} from "@/components/navigation/tab-bar-metrics";
import { MembershipNotices } from "@/components/ledgers/membership-notices";
import { ADD_INCOME_BAR_HEIGHT } from "@/components/income/income-list";
import { AppStack } from "@/components/navigation/app-stack";
import { ConfettiHost } from "@/components/ui/confetti";
import { SnackbarHost } from "@/components/ui/snackbar";
import { DatabaseGate } from "@/db/database-gate";
import { initSentry, wrapRoot } from "@/lib/sentry";
import { ThemeProvider } from "@/theme";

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
                <HelpSheet />
                <ShakeForHelp />
                <MembershipNotices />
              </DatabaseGate>
              <ConfettiHost />
            </BottomSheetModalProvider>
            {/* Outside the sheet provider, so messages show above open sheets. */}
            <AppSnackbarHost />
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
