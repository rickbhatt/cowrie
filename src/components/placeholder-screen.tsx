import type { ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarHeight } from "@/components/navigation/tab-bar-metrics";
import { Text } from "@/components/ui/text";

/** Stand-in for a tab screen until its task builds it (Home T10, Expenses T12, ...). */
export function PlaceholderScreen({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  const { top } = useSafeAreaInsets();
  const tabBarHeight = useTabBarHeight();
  return (
    <View
      className="flex-1 items-center justify-center gap-2 bg-background px-screen"
      style={{ paddingTop: top, paddingBottom: tabBarHeight }}
    >
      <Text variant="title">{title}</Text>
      <Text variant="muted">Coming soon</Text>
      {children}
    </View>
  );
}
