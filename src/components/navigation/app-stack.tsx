import { Stack } from "expo-router";

import { useNeedsFirstCycle } from "@/data";
import { useNotificationRouting } from "@/lib/notifications";
import { useInviteLinkAfterSetup } from "@/stores/invite-link.store";
import { useThemeColors } from "@/theme";

const HIDDEN_HEADER = { headerShown: false } as const;

/**
 * The app's screens. On a fresh install there's no cycle yet, so only the welcome carousel
 * (the entry) and the first-cycle picker are open; once the picker creates the cycle the
 * guard flips and the router moves on to the tabs, and neither is reachable again. Declare
 * every new route in one of the groups: an undeclared route isn't guarded, and on a fresh
 * install the router could open it in place of the welcome carousel.
 * A tapped notification, or an invite link, opens its route once the tabs are available.
 */
export function AppStack() {
  const needsFirstCycle = useNeedsFirstCycle();
  const colors = useThemeColors();
  useNotificationRouting(!needsFirstCycle);
  useInviteLinkAfterSetup(needsFirstCycle);
  return (
    <Stack
      screenOptions={{
        // Paints behind every screen, so transitions don't flash the navigator's own colour.
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Protected guard={needsFirstCycle}>
        <Stack.Screen name="welcome" options={HIDDEN_HEADER} />
        <Stack.Screen name="first-cycle" options={HIDDEN_HEADER} />
      </Stack.Protected>
      <Stack.Protected guard={!needsFirstCycle}>
        <Stack.Screen name="(tabs)" options={HIDDEN_HEADER} />
        <Stack.Screen name="income" options={HIDDEN_HEADER} />
        <Stack.Screen name="category/[id]" options={HIDDEN_HEADER} />
        <Stack.Screen name="cycles" options={HIDDEN_HEADER} />
        <Stack.Screen name="goals/index" options={HIDDEN_HEADER} />
        <Stack.Screen name="goals/[id]" options={HIDDEN_HEADER} />
        <Stack.Screen name="ledgers/index" options={HIDDEN_HEADER} />
        <Stack.Screen name="ledgers/[id]" options={HIDDEN_HEADER} />
        <Stack.Screen name="join/index" options={HIDDEN_HEADER} />
        <Stack.Screen name="join/[code]" options={HIDDEN_HEADER} />
        <Stack.Screen name="settings/cycle" options={HIDDEN_HEADER} />
        <Stack.Screen name="settings/income-budget" options={HIDDEN_HEADER} />
        <Stack.Screen name="settings/categories" options={HIDDEN_HEADER} />
        <Stack.Screen name="settings/export" options={HIDDEN_HEADER} />
        <Stack.Screen name="settings/appearance" options={HIDDEN_HEADER} />
        <Stack.Screen name="settings/backup" options={HIDDEN_HEADER} />
        <Stack.Screen name="settings/account" options={HIDDEN_HEADER} />
        <Stack.Screen name="settings/find-backup" options={HIDDEN_HEADER} />
        <Stack.Screen name="settings/restore" options={HIDDEN_HEADER} />
        <Stack.Screen name="settings/about" options={HIDDEN_HEADER} />
        <Stack.Screen name="settings/feedback" options={HIDDEN_HEADER} />
      </Stack.Protected>
    </Stack>
  );
}
