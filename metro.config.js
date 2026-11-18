const { getDefaultConfig } = require("expo/metro-config");
const { withNativewind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);

// drizzle-kit migrations (.sql) are bundled as source; babel inlines them.
config.resolver.sourceExts.push("sql");

// react-native-reusables components are sized for 1rem = 16px (the web
// default); NativeWind otherwise inlines rem as 14px.
module.exports = withNativewind(config, { inlineRem: 16 });
