import { useFocusEffect } from "expo-router";
import { useCallback, type ReactNode } from "react";
import { ActivityIndicator, BackHandler, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DynamicIcon } from "@/components/dynamic-icon";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import { showSnackbar, useSnackbarStore } from "@/stores/snackbar.store";
import { useThemeColors } from "@/theme";
import type { DynamicIconProps } from "@/types";

/**
 * A full-screen step of the Drive flow (Checking Google Drive, No backup found, Backing
 * up): a spinner or a 96 tile with an icon, a title, a line of copy and the actions under it.
 */
export function StatusScreen({
  loading = false,
  icon,
  tone = "brand",
  title,
  description,
  children,
}: {
  loading?: boolean;
  icon?: Pick<DynamicIconProps, "family" | "name">;
  tone?: "brand" | "destructive" | "muted";
  title: string;
  description: string;
  /** The actions, stacked full width. */
  children?: ReactNode;
}) {
  const colors = useThemeColors();
  const { top, bottom } = useSafeAreaInsets();
  return (
    <View
      className="flex-1 justify-center gap-8 bg-background px-screen"
      style={{ paddingTop: top + 24, paddingBottom: bottom + 24 }}
    >
      <View className="items-center gap-3.5 px-5">
        {loading ? (
          <View className="size-24 items-center justify-center">
            <ActivityIndicator size="large" color={colors.brand} />
          </View>
        ) : icon ? (
          <View
            className={cn(
              "size-24 items-center justify-center rounded-[32px]",
              tone === "destructive"
                ? "bg-destructive-soft"
                : tone === "muted"
                  ? "bg-raised"
                  : "bg-brand-soft",
            )}
          >
            <DynamicIcon
              {...(icon as DynamicIconProps)}
              size={40}
              className={
                tone === "destructive"
                  ? "text-destructive"
                  : tone === "muted"
                    ? "text-muted-foreground"
                    : "text-brand-text"
              }
            />
          </View>
        ) : null}
        <Text
          role="heading"
          className="mt-1.5 text-center text-[22px] font-extrabold tracking-[-0.4px]"
        >
          {title}
        </Text>
        <Text className="text-center text-[15px] leading-[22px] text-muted-foreground">
          {description}
        </Text>
      </View>
      {children ? <View className="gap-2.5">{children}</View> : null}
    </View>
  );
}

/** Swallows Android's hardware back while `blocked` (a step that must finish or decide). */
export function useBlockBack(blocked: boolean): void {
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => blocked,
      );
      return () => subscription.remove();
    }, [blocked]),
  );
}

/** How soon a second back press must follow the first to exit. */
export const BACK_TO_EXIT_WINDOW_MS = 2000;

/**
 * While `enabled`, Android's hardware back doesn't leave the screen: the first press says
 * "Press back again to exit" and a second press within the window closes the app.
 */
export function useBackTwiceToExit(enabled: boolean): void {
  useFocusEffect(
    useCallback(() => {
      if (!enabled) return;
      let firstPressAt = 0;
      let hint: number | null = null;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const hideHint = () => {
        if (hint !== null) useSnackbarStore.getState().hide(hint);
        hint = null;
      };
      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          const now = Date.now();
          if (now - firstPressAt < BACK_TO_EXIT_WINDOW_MS) {
            hideHint();
            BackHandler.exitApp();
            return true;
          }
          firstPressAt = now;
          hint = showSnackbar({ message: "Press back again to exit" });
          clearTimeout(timer);
          timer = setTimeout(hideHint, BACK_TO_EXIT_WINDOW_MS);
          return true;
        },
      );
      return () => {
        clearTimeout(timer);
        hideHint();
        subscription.remove();
      };
    }, [enabled]),
  );
}
