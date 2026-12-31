import { useRouter, type Href } from "expo-router";
import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DynamicIcon } from "@/components/dynamic-icon";
import { BackButton } from "@/components/income/income-list";
import {
  StyledPressableOpacity,
  StyledPressableScale,
} from "@/components/ui/button";
import { HardPressable } from "@/components/ui/hard-pressable";
import { IconTile } from "@/components/ui/icon-tile";
import { ListRow } from "@/components/ui/list-row";
import { Switch } from "@/components/ui/switch";
import { Text } from "@/components/ui/text";
import { triggerHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import { ICONS, useCategoryColor } from "@/theme";
import type { AppIcon, CategoryColor } from "@/types";

/** The Settings screen, opened from the gear on Manage. */
export const SETTINGS_HREF = "/manage/settings" as Href;

/**
 * A Manage or Settings list row: a tinted icon tile, the section's name with a one-line summary under
 * it (or a value on the right), and a chevron. Opens the section's screen; without the
 * chevron it runs an action instead.
 */
export function SettingsLinkRow({
  icon,
  hue,
  title,
  subtitle,
  value,
  chevron = true,
  onPress,
}: {
  icon: AppIcon;
  /** The tile's tint, one of the category hues so it reads in both themes. */
  hue: CategoryColor;
  title: string;
  subtitle?: string;
  value?: string;
  chevron?: boolean;
  onPress: () => void;
}) {
  const { solid, glyph } = useCategoryColor(hue);
  return (
    <ListRow
      title={title}
      subtitle={subtitle}
      value={value}
      chevron={chevron}
      onPress={onPress}
      leading={
        <IconTile
          glyph={ICONS[icon]}
          size="row"
          tileColor={solid}
          iconColor={glyph}
          className="border-[1.5px] border-ink"
        />
      }
    />
  );
}

/** A Settings list row like `SettingsLinkRow`, with a switch instead of a screen to open. */
export function SettingsSwitchRow({
  icon,
  hue,
  title,
  subtitle,
  checked,
  onCheckedChange,
}: {
  icon: AppIcon;
  hue: CategoryColor;
  title: string;
  subtitle?: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  const { solid, glyph } = useCategoryColor(hue);
  return (
    <ListRow
      title={title}
      subtitle={subtitle}
      leading={
        <IconTile
          glyph={ICONS[icon]}
          size="row"
          tileColor={solid}
          iconColor={glyph}
          className="border-[1.5px] border-ink"
        />
      }
      trailing={
        <Switch
          accessibilityLabel={title}
          checked={checked}
          onCheckedChange={onCheckedChange}
        />
      }
    />
  );
}

/** Small print under a card, explaining its settings. */
export function SettingsFootnote({
  children,
  className,
}: {
  children: string;
  className?: string;
}) {
  return (
    <Text
      className={cn(
        "-mt-0.5 px-1.5 text-xs leading-[17px] font-semibold text-muted-foreground",
        className,
      )}
    >
      {children}
    </Text>
  );
}

/**
 * A Manage or Settings sub-screen: Back, the centred title (as on Income and Cycle history), an
 * optional 44 px action on the right (Categories' Add), and a scrolling column of sections.
 */
export function SettingsPage({
  title,
  children,
  className,
  action,
  titleAccessory,
  back = true,
  leading,
  scrollEnabled = true,
  header,
  footer,
  keyboardOffset,
  backTo = "/manage" as Href,
}: {
  title: string;
  /** Sits right after the title, centred with it (Goals' (i)). */
  titleAccessory?: ReactNode;
  children: ReactNode;
  className?: string;
  /** A 44 px button opposite Back. */
  action?: ReactNode;
  /** Off on a screen the user must decide on before leaving. */
  back?: boolean;
  /** A 44 px button in Back's place (Join a ledger's Close). */
  leading?: ReactNode;
  /** Off while a row is being dragged. */
  scrollEnabled?: boolean;
  /** Takes the place of Back · title · action (Goals' select mode). */
  header?: ReactNode;
  /** Pinned under the scrolling column, to the screen's bottom edge (Goals' Delete bar). */
  footer?: ReactNode;
  /**
   * For a page with inputs below the fold: scrolls the focused one this far above the
   * keyboard (the height of a footer that sits on it).
   */
  keyboardOffset?: number;
  /** Where Back goes when there's no screen to return to: Manage, or Settings for its rows. */
  backTo?: Href;
}) {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace(backTo);
  };
  const padding = {
    paddingTop: top + 4,
    paddingBottom: (footer ? 0 : bottom) + 32,
  };
  const content = (
    <>
      {header ? (
        <View className="mb-1.5">{header}</View>
      ) : (
        <View className="mb-1.5 h-[52px] flex-row items-center justify-between">
          {leading ??
            (back ? (
              <BackButton onPress={goBack} />
            ) : (
              <View className="w-11" />
            ))}
          <View className="flex-row items-center gap-1">
            <Text role="heading" className="text-[17px] font-extrabold">
              {title}
            </Text>
            {titleAccessory}
          </View>
          {action ?? <View className="w-11" />}
        </View>
      )}
      {children}
    </>
  );
  return (
    <View className="flex-1 bg-background">
      {keyboardOffset === undefined ? (
        <ScrollView
          className="flex-1"
          contentContainerClassName={cn("gap-2 px-screen", className)}
          contentContainerStyle={padding}
          showsVerticalScrollIndicator={false}
          scrollEnabled={scrollEnabled}
        >
          {content}
        </ScrollView>
      ) : (
        // It doesn't take class names, so the column is a View inside it.
        <KeyboardAwareScrollView
          style={{ flex: 1 }}
          contentContainerStyle={padding}
          bottomOffset={keyboardOffset}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className={cn("gap-2 px-screen", className)}>{content}</View>
        </KeyboardAwareScrollView>
      )}
      {footer}
      {/* The status bar is transparent; this keeps scrolled content from showing under it. */}
      <View
        className="absolute inset-x-0 top-0 bg-background"
        style={{ height: top }}
      />
    </View>
  );
}

/** The gear on Manage's header: a 44 px white square with an ink edge, opening Settings. */
export function SettingsButton({ onPress }: { onPress: () => void }) {
  return (
    <StyledPressableScale
      accessibilityRole="button"
      accessibilityLabel="Settings"
      onPress={() => {
        triggerHaptic("light");
        onPress();
      }}
      className="size-11 items-center justify-center rounded-icon-button border-[1.5px] border-ink bg-card"
    >
      <DynamicIcon {...ICONS.settings} size={21} className="text-foreground" />
    </StyledPressableScale>
  );
}

/** The brand-filled 44 px square in a sub-screen's header (canvas: Categories' Add). */
export function HeaderActionButton({
  icon,
  accessibilityLabel,
  onPress,
}: {
  icon: AppIcon;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  return (
    <HardPressable
      level="accent"
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={() => {
        triggerHaptic("light");
        onPress();
      }}
      className="size-11 items-center justify-center rounded-icon-button border-2 border-on-accent bg-primary"
    >
      <DynamicIcon {...ICONS[icon]} size={22} className="text-on-accent" />
    </HardPressable>
  );
}

/** A selectable row with a check on the chosen one (Appearance). */
export function RadioRow({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <StyledPressableOpacity
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      onPress={() => {
        if (selected) return;
        triggerHaptic("selection");
        onPress();
      }}
      className="h-[52px] flex-row items-center gap-3 px-4"
    >
      <Text variant="body" className="flex-1">
        {label}
      </Text>
      {selected ? (
        <DynamicIcon {...ICONS.check} size={20} className="text-brand" />
      ) : null}
    </StyledPressableOpacity>
  );
}
