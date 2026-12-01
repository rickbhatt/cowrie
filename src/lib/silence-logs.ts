/**
 * Drops known-harmless dev warnings from third-party libraries so they don't
 * clutter Metro's terminal. Imported first in the root layout.
 *
 * - Reanimated's "Dependencies should only be used on the web" comes from
 *   @gorhom/bottom-sheet and react-native-keyboard-controller passing dependency
 *   arrays to Reanimated hooks; native ignores them, nothing to fix on our side.
 *
 * LogBox.ignoreLogs only hides LogBox toasts (the terminal still prints them),
 * so this filters console.warn itself. Match exact messages only.
 */
const IGNORED_WARNINGS = [
  "[Reanimated] Dependencies should only be used on the web",
];

if (__DEV__) {
  const warn = console.warn;
  console.warn = (...args: unknown[]) => {
    const first = args[0];
    if (
      typeof first === "string" &&
      IGNORED_WARNINGS.some((prefix) => first.startsWith(prefix))
    ) {
      return;
    }
    warn(...args);
  };
}
