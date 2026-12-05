import { useSegments } from "expo-router";
import { Accelerometer } from "expo-sensors";
import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { KeyboardController } from "react-native-keyboard-controller";

import { useShakeForHelp } from "@/data";
import { triggerHaptic } from "@/lib/haptics";
import { isOverlayOpen } from "@/lib/overlays";
import { createShakeDetector } from "@/lib/shake";
import { useHelpStore } from "@/stores/help.store";

import { helpScreenFor } from "./routes";

/**
 * Pass on every reading the sensor gives. expo-sensors registers at Android's normal rate
 * (without the high-sampling-rate permission), a reading about every 65 ms on a Moto Edge 40
 * Neo while it moves; this interval only drops readings, it can't add any. The detector is
 * tested at that rate and skips readings that come faster.
 */
const SAMPLE_INTERVAL_MS = 20;

function useAppActive(): boolean {
  const [active, setActive] = useState(AppState.currentState === "active");
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) =>
      setActive(state === "active"),
    );
    return () => subscription.remove();
  }, []);
  return active;
}

/**
 * Shake for help: shaking the phone opens the help sheet for the screen on top. Listens to
 * the accelerometer only while the app is in the foreground and the Settings switch is on.
 * A shake does nothing while the keyboard, a sheet (the help sheet too), a dialog, a menu or
 * a date picker is up, or on a screen without help. Mounted once by the root layout.
 */
export function ShakeForHelp() {
  const enabled = useShakeForHelp();
  const active = useAppActive();
  const segments = useSegments();
  const route = useRef<readonly string[]>(segments);
  useEffect(() => {
    route.current = segments;
  });

  useEffect(() => {
    if (!enabled || !active) return;
    let subscription: { remove: () => void } | null = null;
    let cancelled = false;
    const detector = createShakeDetector();

    void Accelerometer.isAvailableAsync()
      .then((available) => {
        if (!available || cancelled) return;
        Accelerometer.setUpdateInterval(SAMPLE_INTERVAL_MS);
        subscription = Accelerometer.addListener(({ x, y, z, timestamp }) => {
          if (!detector.push({ x, y, z, timeMs: timestamp * 1000 })) return;
          if (useHelpStore.getState().open) return;
          if (isOverlayOpen() || KeyboardController.isVisible()) return;
          const screen = helpScreenFor(route.current);
          if (!screen) return;
          triggerHaptic("medium");
          useHelpStore.getState().showScreen(screen);
        });
      })
      // No sensor, or it can't be read: shaking just does nothing.
      .catch(() => {});

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [enabled, active]);

  return null;
}
