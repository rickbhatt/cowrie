import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useEffect } from "react";

/*
 * What every local notification shares: they're shown while the app is open too, and a tap
 * on one with a `url` in its data opens that route.
 */

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

function openFrom(response: Notifications.NotificationResponse | null): void {
  if (
    !response ||
    response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER
  ) {
    return;
  }
  const url = response.notification.request.content.data?.url;
  if (typeof url !== "string") return;
  // Handled once: don't open it again the next time the app starts.
  Notifications.clearLastNotificationResponse();
  router.push(url as never);
}

/**
 * Opens the route of a tapped notification: the one that launched the app, then any tapped
 * while it runs. Mount once, where the app's routes are available (`enabled` false until
 * then, e.g. before the first cycle exists).
 */
export function useNotificationRouting(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    openFrom(Notifications.getLastNotificationResponse());
    const subscription =
      Notifications.addNotificationResponseReceivedListener(openFrom);
    return () => subscription.remove();
  }, [enabled]);
}
