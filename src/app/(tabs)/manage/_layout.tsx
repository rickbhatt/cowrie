import { Stack } from "expo-router";

import { useThemeColors } from "@/theme";

/**
 * The Manage tab: Manage itself, with Settings pushed on top from its gear, so the tab bar
 * stays in place (Manage active) on both.
 */
export default function ManageLayout() {
  const colors = useThemeColors();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="settings" />
    </Stack>
  );
}
