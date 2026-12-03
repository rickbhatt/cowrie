import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

import type { HapticFeedback } from "@/types";

// Android: the haptics engine (no VIBRATE permission, crisper than the
// Vibrator-based impactAsync). iOS/web: the standard impact/selection APIs.
const androidHaptics: Record<HapticFeedback, Haptics.AndroidHaptics> = {
  light: Haptics.AndroidHaptics.Keyboard_Tap,
  medium: Haptics.AndroidHaptics.Virtual_Key,
  heavy: Haptics.AndroidHaptics.Long_Press,
  selection: Haptics.AndroidHaptics.Clock_Tick,
  error: Haptics.AndroidHaptics.Reject,
  success: Haptics.AndroidHaptics.Confirm,
};

const impactStyles: Record<
  Exclude<HapticFeedback, "selection" | "error" | "success">,
  Haptics.ImpactFeedbackStyle
> = {
  light: Haptics.ImpactFeedbackStyle.Light,
  medium: Haptics.ImpactFeedbackStyle.Medium,
  heavy: Haptics.ImpactFeedbackStyle.Heavy,
};

export function triggerHaptic(feedback: HapticFeedback) {
  // Haptics are best-effort; never let a failure surface to the UI.
  const run = () => {
    if (Platform.OS === "android") {
      return Haptics.performAndroidHapticsAsync(androidHaptics[feedback]);
    }
    if (feedback === "selection") return Haptics.selectionAsync();
    if (feedback === "error") {
      return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
    if (feedback === "success") {
      return Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      );
    }
    return Haptics.impactAsync(impactStyles[feedback]);
  };
  run().catch(() => {});
}
