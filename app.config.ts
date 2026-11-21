import { ConfigContext, ExpoConfig } from "expo/config";

// Set per build profile in eas.json ("env": { "APP_VARIANT": "dev" }), and
// for local runs: `cross-env APP_VARIANT=dev expo start` (Windows-safe).
// Each variant gets its own package id, so dev, preview and production
// builds install side by side on one phone.
const variant = process.env.APP_VARIANT;

const BASE_ID = "com.ritankar.wallettrace";
const BASE_NAME = "WalletTrace";

const getUniqueIdentifier = () => {
  switch (variant) {
    case "dev":
      return `${BASE_ID}.dev`;
    case "preview":
      return `${BASE_ID}.preview`;
    default:
      return BASE_ID;
  }
};

const getAppName = () => {
  switch (variant) {
    case "dev":
      return `${BASE_NAME} Dev`;
    case "preview":
      return `${BASE_NAME} Preview`;
    default:
      return BASE_NAME;
  }
};

// Manrope (assets/fonts), embedded at build time as one "Manrope" family so fontWeight picks
// the face on both platforms (iOS reads the family from the files; Android needs the
// definitions).
const MANROPE_WEIGHTS = [
  ["Regular", 400],
  ["Medium", 500],
  ["SemiBold", 600],
  ["Bold", 700],
  ["ExtraBold", 800],
] as const;
const manropePath = (face: string) => `./assets/fonts/Manrope-${face}.ttf`;

const getConfig = ({ config }: ConfigContext): ExpoConfig => ({
  // Anything still in app.json arrives here. Keep the spread so a leftover
  // app.json doesn't get silently ignored.
  ...config,
  name: getAppName(),
  slug: "wallettrace", // must match the EAS project slug
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/images/icon.png",
  scheme: "wallettrace",
  userInterfaceStyle: "automatic",
  ios: {
    icon: "./assets/expo.icon",
    bundleIdentifier: getUniqueIdentifier(),
  },
  android: {
    adaptiveIcon: {
      backgroundColor: "#E6F4FE",
      foregroundImage: "./assets/images/android-icon-foreground.png",
      backgroundImage: "./assets/images/android-icon-background.png",
      monochromeImage: "./assets/images/android-icon-monochrome.png",
    },
    predictiveBackGestureEnabled: false,
    package: getUniqueIdentifier(),
  },
  web: {
    output: "server",
    favicon: "./assets/images/favicon.png",
    bundler: "metro",
  },
  plugins: [
    "expo-router",
    "expo-sqlite",
    // Transparent system navigation bar (no contrast scrim behind 3-button nav), so the
    // tab bar's colour shows through; ThemeProvider sets the button colour per theme.
    ["expo-navigation-bar", { enforceContrast: false }],
    // Long-press the launcher icon → "Add expense" (canvas: extra entry points).
    "./plugins/with-android-shortcuts.js",
    [
      "expo-font",
      {
        ios: { fonts: MANROPE_WEIGHTS.map(([face]) => manropePath(face)) },
        android: {
          fonts: [
            {
              fontFamily: "Manrope",
              fontDefinitions: MANROPE_WEIGHTS.map(([face, weight]) => ({
                path: manropePath(face),
                weight,
              })),
            },
          ],
        },
      },
    ],
    [
      "expo-splash-screen",
      {
        backgroundColor: "#208AEF",
        image: "./assets/images/splash-icon.png",
        imageWidth: 76,
      },
    ],
    [
      "expo-dev-client",
      {
        launchMode: "most-recent",
        defaultLaunchURL: "http://localhost:8081",
        android: {
          defaultLaunchURL: "http://10.0.2.2:8081",
        },
        toolsButton: true,
        skipOnboarding: true,
        showMenuAtLaunch: false,
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  owner: "ritankar",
});

export default getConfig;
