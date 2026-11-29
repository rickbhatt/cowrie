import { NavigationBar } from "expo-navigation-bar";
import { ThemeProvider as NavigationThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, type ReactNode } from "react";
import { Appearance, useColorScheme as useRNColorScheme } from "react-native";

import { useThemeStore } from "@/stores/theme.store";
import type { ColorScheme, ThemeColors } from "@/types";

import { categoryColor } from "./categories";
import { COLORS } from "./colors";
import { NAV_THEME } from "./navigation";

/** The active scheme, after the app's override. */
export function useColorScheme(): ColorScheme {
  return useRNColorScheme() === "dark" ? "dark" : "light";
}

/** Colour tokens for the active scheme, for props that can't take a className. */
export function useThemeColors(): ThemeColors {
  return COLORS[useColorScheme()];
}

/** A category's foreground and tile colours for the active scheme. */
export function useCategoryColor(key: string) {
  return categoryColor(key, useColorScheme());
}

/**
 * Follows the system scheme unless the theme store overrides it. The override goes through
 * `Appearance.setColorScheme`, so NativeWind's dark variables, `useColorScheme()` and native
 * UI (alerts, pickers, keyboard) all switch together.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const preference = useThemeStore((s) => s.preference);
  const scheme = useColorScheme();

  useEffect(() => {
    Appearance.setColorScheme(preference === "system" ? "auto" : preference);
  }, [preference]);

  return (
    <NavigationThemeProvider value={NAV_THEME[scheme]}>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      {/*
       * Android: the bar is transparent (enforceContrast off). "dark" here means dark buttons,
       * which the light theme needs. Dark keeps its earlier value ("dark") until it gets its
       * own pass; its buttons should probably be "light".
       */}
      <NavigationBar style="dark" />
      {children}
    </NavigationThemeProvider>
  );
}
