import { DarkTheme, DefaultTheme, type Theme } from "expo-router";

import type { ColorScheme } from "@/types";

import { COLORS } from "./colors";

/** React Navigation themes built from the colour tokens. */
export const NAV_THEME: Record<ColorScheme, Theme> = {
  light: {
    ...DefaultTheme,
    colors: {
      background: COLORS.light.background,
      border: COLORS.light.border,
      card: COLORS.light.card,
      notification: COLORS.light.destructive,
      primary: COLORS.light.brand,
      text: COLORS.light.foreground,
    },
  },
  dark: {
    ...DarkTheme,
    colors: {
      background: COLORS.dark.background,
      border: COLORS.dark.border,
      card: COLORS.dark.card,
      notification: COLORS.dark.destructive,
      primary: COLORS.dark.brand,
      text: COLORS.dark.foreground,
    },
  },
};
