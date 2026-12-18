// The app's entry (package.json "main"). When Android starts Cowrie for a background task
// there's no screen, so Expo Router never loads the routes (src/app/_layout.tsx included).
// The background backup task is defined here, before Expo Router, so it exists on every
// start, with or without a screen.
import "@/lib/background-backup";
import "expo-router/entry";
