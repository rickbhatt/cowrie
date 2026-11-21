// Plain CommonJS: the Expo config loader can't follow TypeScript imports from app.config.ts.
// `src/lib/deep-links.test.ts` fails if LINK_PATH or ICON_COLORS drift from the app's.
const {
  AndroidConfig,
  withAndroidManifest,
  withDangerousMod,
  withStringsXml,
} = require("expo/config-plugins");
const fs = require("node:fs");
const path = require("node:path");

/** Same as `ADD_EXPENSE_PATH` in `src/lib/deep-links.ts`. */
const LINK_PATH = "add-expense";
/** The canvas's centre Add: `primary` / `primaryForeground` from `src/theme/colors.ts`. */
const ICON_COLORS = {
  light: { fill: "#4B3FE0", glyph: "#FFFFFF" },
  dark: { fill: "#5B50F0", glyph: "#FFFFFF" },
};

const SHORTCUTS_FILE = "shortcuts";
const ICON = "shortcut_add_expense";
const SHORT_LABEL = "shortcut_add_expense_short";
const LONG_LABEL = "shortcut_add_expense_long";
const LABEL = "Add expense";

// A brand circle with a white "+" (48dp canvas, 44dp circle, 24dp glyph).
const iconXml = ({ fill, glyph }) => `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="48dp"
    android:height="48dp"
    android:viewportWidth="48"
    android:viewportHeight="48">
  <path
      android:fillColor="${fill}"
      android:pathData="M24,2a22,22 0,1 1,0 44a22,22 0,1 1,0 -44z" />
  <path
      android:fillColor="${glyph}"
      android:pathData="M22.5,15h3v7.5h7.5v3h-7.5v7.5h-3v-7.5h-7.5v-3h7.5z" />
</vector>
`;

const shortcutsXml = (link, pkg) => `<?xml version="1.0" encoding="utf-8"?>
<shortcuts xmlns:android="http://schemas.android.com/apk/res/android">
  <shortcut
      android:shortcutId="add_expense"
      android:enabled="true"
      android:icon="@drawable/${ICON}"
      android:shortcutShortLabel="@string/${SHORT_LABEL}"
      android:shortcutLongLabel="@string/${LONG_LABEL}">
    <intent
        android:action="android.intent.action.VIEW"
        android:data="${link}"
        android:targetPackage="${pkg}"
        android:targetClass="${pkg}.MainActivity" />
  </shortcut>
</shortcuts>
`;

function writeFile(file, contents) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, contents);
}

/**
 * Android app shortcut: long-press the launcher icon → "Add expense", which opens
 * `<scheme>://add-expense` in this build's MainActivity (`src/app/+native-intent.tsx` turns
 * it into the Add expense sheet). A static shortcut, so it's there from install.
 *
 * Writes `res/xml/shortcuts.xml`, its icon and labels, and points MainActivity at them. The
 * intent names this variant's own package, so dev, preview and production builds installed
 * side by side each open themselves.
 *
 * @type {import("expo/config-plugins").ConfigPlugin}
 */
const withAndroidShortcuts = (config) => {
  const pkg = config.android?.package;
  const scheme = Array.isArray(config.scheme)
    ? config.scheme[0]
    : config.scheme;
  if (!pkg || !scheme) {
    throw new Error(
      "with-android-shortcuts needs android.package and scheme in the app config",
    );
  }
  const link = `${scheme}://${LINK_PATH}`;

  config = withDangerousMod(config, [
    "android",
    (cfg) => {
      const res = path.join(
        cfg.modRequest.platformProjectRoot,
        "app/src/main/res",
      );
      writeFile(
        path.join(res, "xml", `${SHORTCUTS_FILE}.xml`),
        shortcutsXml(link, pkg),
      );
      writeFile(
        path.join(res, "drawable", `${ICON}.xml`),
        iconXml(ICON_COLORS.light),
      );
      writeFile(
        path.join(res, "drawable-night", `${ICON}.xml`),
        iconXml(ICON_COLORS.dark),
      );
      return cfg;
    },
  ]);

  config = withStringsXml(config, (cfg) => {
    for (const name of [SHORT_LABEL, LONG_LABEL]) {
      cfg.modResults = AndroidConfig.Strings.setStringItem(
        [{ $: { name, translatable: "false" }, _: LABEL }],
        cfg.modResults,
      );
    }
    return cfg;
  });

  return withAndroidManifest(config, (cfg) => {
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(
      cfg.modResults,
    );
    activity["meta-data"] = [
      ...(activity["meta-data"] ?? []).filter(
        (m) => m.$["android:name"] !== "android.app.shortcuts",
      ),
      {
        $: {
          "android:name": "android.app.shortcuts",
          "android:resource": `@xml/${SHORTCUTS_FILE}`,
        },
      },
    ];
    return cfg;
  });
};

module.exports = withAndroidShortcuts;
module.exports.LINK_PATH = LINK_PATH;
module.exports.ICON_COLORS = ICON_COLORS;
