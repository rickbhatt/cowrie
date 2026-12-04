import { ConfigContext, ExpoConfig } from "expo/config";

// Set per build profile in eas.json ("env": { "APP_VARIANT": "dev" }), and
// for local runs: `cross-env APP_VARIANT=dev expo start` (Windows-safe).
// Each variant gets its own package id, so dev, preview and production
// builds install side by side on one phone.
const variant = process.env.APP_VARIANT;

const BASE_ID = "com.ritankar.cowrie";
const BASE_NAME = "Cowrie";

const EAS_PROJECT_ID = "96bf9783-8f8c-467d-b1ce-f5b581c661b6";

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

// Production and preview keep separate user-facing versions; bump the one you're releasing.
// `eas update` doesn't apply the profile's env, so set APP_VARIANT when publishing, or the
// update gets the production version (and runtime) and preview builds never receive it.
const PRODUCTION_VERSION = "1.0.0";
const PREVIEW_VERSION = "1.10.0";

const getAppVersion = () =>
  variant === "dev" || variant === "preview"
    ? PREVIEW_VERSION
    : PRODUCTION_VERSION;

// Manrope (assets/fonts), embedded at build time as one "Manrope" family so fontWeight picks
// the face.
const MANROPE_WEIGHTS = [
  ["Regular", 400],
  ["Medium", 500],
  ["SemiBold", 600],
  ["Bold", 700],
  ["ExtraBold", 800],
] as const;
const manropePath = (face: string) => `./assets/fonts/Manrope-${face}.ttf`;

// Sentry (crash and error reports). Only preview and production builds report (see
// src/lib/sentry.ts). Source maps upload from release builds when SENTRY_AUTH_TOKEN is set
// (an EAS secret); org and project come from SENTRY_ORG / SENTRY_PROJECT. Without the token
// (or in dev builds) the upload step is skipped, so builds don't fail on it.
const sentryPlugin: [string, Record<string, unknown>] = [
  "@sentry/react-native/expo",
  {
    url: "https://sentry.io/",
    ...(process.env.SENTRY_ORG && { organization: process.env.SENTRY_ORG }),
    ...(process.env.SENTRY_PROJECT && { project: process.env.SENTRY_PROJECT }),
    disableAutoUpload: variant === "dev" || !process.env.SENTRY_AUTH_TOKEN,
  },
];

const getConfig = ({ config }: ConfigContext): ExpoConfig => ({
  // Anything still in app.json arrives here. Keep the spread so a leftover
  // app.json doesn't get silently ignored.
  ...config,
  name: getAppName(),
  slug: "cowrie", // must match the EAS project slug
  version: getAppVersion(),
  // Android only for now; iOS and web are off until they're set up.
  platforms: ["android"],
  orientation: "portrait",
  icon: "./assets/images/cowrie-adaptive-icon.png",
  scheme: "cowrie",
  userInterfaceStyle: "automatic",
  android: {
    adaptiveIcon: {
      // Theme brand-soft (COLORS.light.brandSoft): the full brand indigo is too dark behind
      // the tan shell.
      backgroundColor: "#EEEBFF",
      foregroundImage: "./assets/images/cowrie-adaptive-icon.png",
      monochromeImage: "./assets/images/cowrie-icon-monochrome.png",
    },
    predictiveBackGestureEnabled: false,
    // No Android Auto Backup: the app's own Drive backup is the only restore path, so a
    // reinstall never brings back an old DB behind the user's back.
    allowBackup: false,
    package: getUniqueIdentifier(),
  },

  plugins: [
    "expo-router",
    "expo-sqlite",
    // Sign-in for Drive backups (Android needs no options; iOS is off).
    "@react-native-google-signin/google-signin",
    // Local notifications only (backup progress); no push.
    // Status-bar icon: the cowrie as a white silhouette (Android tints it); accent is the
    // theme brand-soft (COLORS.light.brandSoft), matching the adaptive icon background.
    [
      "expo-notifications",
      {
        icon: "./assets/images/cowrie-notification-icon.png",
        color: "#EEEBFF",
      },
    ],
    // Transparent system navigation bar (no contrast scrim behind 3-button nav), so the
    // tab bar's colour shows through; ThemeProvider sets the button colour per theme.
    ["expo-navigation-bar", { enforceContrast: false }],
    [
      "expo-font",
      {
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
        // The app's background (COLORS.*.background), so launch blends into the first screen.
        backgroundColor: "#FAF6EE",
        image: "./assets/images/cowrie-splash-icon.png",
        imageWidth: 200,
        dark: { backgroundColor: "#121110" },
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
    sentryPlugin,
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    ...config.extra,
    eas: { projectId: EAS_PROJECT_ID },
    // Read at runtime: Sentry reports only from preview and production.
    appVariant: variant ?? "production",
  },
  owner: "ritankar",
  // EAS Update. With "appVersion" an update only reaches builds with the same `version`,
  // so bump `version` whenever native code changes (new native package, SDK upgrade).
  runtimeVersion: { policy: "appVersion" },
  updates: {
    url: `https://u.expo.dev/${EAS_PROJECT_ID}`,
  },
});

export default getConfig;
