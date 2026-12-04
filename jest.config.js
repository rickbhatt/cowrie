// https://docs.expo.dev/develop/unit-testing/
/** @type {import('jest').Config} */
module.exports = {
  preset: "jest-expo",
  // Packages that ship untranspiled ESM/TSX and must go through babel.
  transformIgnorePatterns: [
    "node_modules/(?!(.bun|(jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|react-native-svg|nativewind|react-native-css|pressto|@rn-primitives/.*|drizzle-orm|standard-navigation|@sentry/.*))",
  ],
  // Reanimated 4 / worklets: resolve their web builds under Jest (no native runtime).
  resolver: "react-native-reanimated/jest/resolver",
  setupFiles: ["react-native-gesture-handler/jestSetup"],
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  // src/app holds routes only; tests live next to the code they test.
  testPathIgnorePatterns: ["/node_modules/", "/android/", "/ios/"],
};
