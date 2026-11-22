import {
  BottomTabBarHeightCallbackContext,
  type BottomTabBarProps,
  type BottomTabViewRoute,
} from "expo-router/tabs";
import { use, useEffect } from "react";
import { View } from "react-native";

import { DynamicIcon, type DynamicIconProps } from "@/components/dynamic-icon";
import { ExpenseSelectionBar } from "@/components/expenses/selection";
import { StyledPressableScale } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { triggerHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import { useSelectedExpenseCount } from "@/stores/expense-selection.store";
import { ICONS } from "@/theme";

import { AddEntryButton } from "./add-entry-button";
import {
  TAB_BAR_OVERHANG as OVERHANG,
  TAB_BAR_PADDING_TOP as PADDING_TOP,
  TAB_ITEM_HEIGHT as ITEM_HEIGHT,
  tabBarBottomPadding,
  tabBarHeight,
} from "./tab-bar-metrics";

/** The raised "+" sits this far above its cell. */
const ADD_RAISE = 18;

type IconGlyph = Pick<DynamicIconProps, "family" | "name">;
type TabIcon = { active: IconGlyph; inactive: IconGlyph };

/**
 * Icons for each tab route (file name under `src/app/(tabs)`): filled when active, line
 * when not.
 */
const TAB_ICONS: Record<string, TabIcon> = {
  index: { active: { family: "Ionicons", name: "home" }, inactive: ICONS.home },
  expenses: {
    active: { family: "Ionicons", name: "receipt" },
    inactive: ICONS.expenses,
  },
  insights: {
    active: { family: "Ionicons", name: "bar-chart" },
    inactive: ICONS.insights,
  },
  settings: {
    active: { family: "Ionicons", name: "settings" },
    inactive: ICONS.settings,
  },
};

/**
 * The app's tab bar (canvas `TabBar`): Home · Expenses · [+] · Insights · Settings, with the
 * centre "+" raised above a solid bar. Pass it as the tabs navigator's `tabBar`; the
 * first two routes go left of the "+", the rest right.
 */
export function TabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: BottomTabBarProps) {
  // Select mode on the Expenses list swaps the tabs for its Delete bar.
  const selecting =
    useSelectedExpenseCount() > 0 &&
    state.routes[state.index]?.name === "expenses";
  const padBottom = tabBarBottomPadding(insets.bottom);
  const barHeight = tabBarHeight(insets.bottom);

  // Keep `useBottomTabBarHeight()` in step with the real bar.
  const reportHeight = use(BottomTabBarHeightCallbackContext);
  useEffect(() => reportHeight?.(barHeight), [reportHeight, barHeight]);

  const renderTab = (route: BottomTabViewRoute) => {
    const index = state.routes.indexOf(route);
    const focused = index === state.index;
    const { options } = descriptors[route.key];
    const label = options.title ?? route.name;
    return (
      <TabItem
        key={route.key}
        label={label}
        icon={TAB_ICONS[route.name] ?? TAB_ICONS.index}
        focused={focused}
        onPress={() => {
          const event = emitter.emit({
            type: "tabPress",
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) {
            // Light tick only when the tab actually changes; the centre "+" uses medium.
            triggerHaptic("light");
            navigateToTab(route.key);
          }
        }}
        onLongPress={() =>
          emitter.emit({ type: "tabLongPress", target: route.key })
        }
      />
    );
  };

  const half = Math.ceil(state.routes.length / 2);
  return (
    <View
      pointerEvents="box-none"
      className="absolute right-0 bottom-0 left-0"
      style={{ height: barHeight + OVERHANG }}
    >
      <View
        className="absolute right-0 bottom-0 left-0 border-t border-tab-bar-border bg-tab-bar"
        style={{ top: OVERHANG }}
      />
      {selecting ? (
        <View
          className="flex-row px-2"
          style={{
            marginTop: OVERHANG,
            paddingTop: PADDING_TOP,
            paddingBottom: padBottom,
            height: barHeight,
          }}
        >
          <ExpenseSelectionBar />
        </View>
      ) : (
        <View
          role="tablist"
          className="flex-row px-2"
          style={{
            marginTop: OVERHANG,
            paddingTop: PADDING_TOP,
            paddingBottom: padBottom,
          }}
        >
          {state.routes.slice(0, half).map(renderTab)}
          <View className="flex-1 items-center" style={{ height: ITEM_HEIGHT }}>
            <View style={{ marginTop: -ADD_RAISE }}>
              <AddEntryButton />
            </View>
          </View>
          {state.routes.slice(half).map(renderTab)}
        </View>
      )}
    </View>
  );
}

function TabItem({
  label,
  icon,
  focused,
  onPress,
  onLongPress,
}: {
  label: string;
  icon: TabIcon;
  focused: boolean;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const color = focused ? "text-brand-text" : "text-tab-inactive";
  return (
    <StyledPressableScale
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: focused }}
      onPress={onPress}
      onLongPress={onLongPress}
      className="flex-1 items-center justify-center gap-1"
      style={{ height: ITEM_HEIGHT }}
    >
      <DynamicIcon
        {...(focused ? icon.active : icon.inactive)}
        size={24}
        className={color}
      />
      <Text
        numberOfLines={1}
        className={cn(
          "text-[11px]",
          color,
          focused ? "font-extrabold" : "font-semibold",
        )}
      >
        {label}
      </Text>
    </StyledPressableScale>
  );
}
