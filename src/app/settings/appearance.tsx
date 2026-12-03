import { Fragment } from "react";

import { THEME_LABELS } from "@/components/settings/labels";
import {
  RadioRow,
  SETTINGS_HREF,
  SettingsFootnote,
  SettingsPage,
} from "@/components/settings/settings-parts";
import { Card } from "@/components/ui/card";
import { ListDivider, ListSectionLabel } from "@/components/ui/list-row";
import { setThemePreference, useThemePreference } from "@/data";

const THEMES = ["system", "light", "dark"] as const;

/** Settings → Appearance: follow the device, or always light or dark. Saved on the device. */
export default function AppearanceSettings() {
  const theme = useThemePreference();
  return (
    <SettingsPage title="Appearance" backTo={SETTINGS_HREF}>
      <ListSectionLabel>Theme</ListSectionLabel>
      <Card
        variant="list"
        accessibilityRole="radiogroup"
        accessibilityLabel="Theme"
        className="overflow-hidden py-0"
      >
        {THEMES.map((value, i) => (
          <Fragment key={value}>
            {i > 0 ? <ListDivider /> : null}
            <RadioRow
              label={THEME_LABELS[value]}
              selected={theme === value}
              onPress={() => setThemePreference(value)}
            />
          </Fragment>
        ))}
      </Card>
      <SettingsFootnote>
        System follows your device’s light or dark mode.
      </SettingsFootnote>
    </SettingsPage>
  );
}
