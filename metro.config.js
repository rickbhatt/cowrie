const { getSentryExpoConfig } = require("@sentry/react-native/metro");
const { withNativewind } = require("nativewind/metro");

// Expo's default config plus Sentry's debug ids, so release source maps match their bundles.
// Expo Router's ErrorBoundary exports get wrapped so a route's render errors are reported.
const config = getSentryExpoConfig(__dirname, {
  autoWrapExpoRouterErrorBoundary: true,
});

// drizzle-kit migrations (.sql) are bundled as source; babel inlines them.
config.resolver.sourceExts.push("sql");

// react-native-reusables components are sized for 1rem = 16px (the web
// default); NativeWind otherwise inlines rem as 14px.
// warnings: "none" silences react-native-css's "declarations dropped" summaries
// (web-only CSS from Tailwind preflight and @expo/log-box); they're advisory.
module.exports = withNativewind(config, { inlineRem: 16, warnings: "none" });
