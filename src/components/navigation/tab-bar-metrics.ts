import { useSafeAreaInsets } from "react-native-safe-area-context";

/** Space above the bar's top edge for the raised "+" and its ring. */
export const TAB_BAR_OVERHANG = 16;
/** Bar padding above the tabs. */
export const TAB_BAR_PADDING_TOP = 8;
/** Height of a tab cell (icon, 4 gap, label). */
export const TAB_ITEM_HEIGHT = 58;

/** Padding under the tabs: clears the system navigation bar / home indicator by 8. */
export function tabBarBottomPadding(insetBottom: number) {
  return insetBottom + 8;
}

/** Height of the bar, from the bottom of the screen to its top edge. */
export function tabBarHeight(insetBottom: number) {
  return (
    TAB_BAR_PADDING_TOP + TAB_ITEM_HEIGHT + tabBarBottomPadding(insetBottom)
  );
}

/**
 * Height of the tab bar from the bottom of the screen to its top edge. The bar floats over
 * the screen (translucent), so tab screens pad their scroll content by this much (plus
 * their own margin) to keep the last item clear of it.
 */
export function useTabBarHeight() {
  return tabBarHeight(useSafeAreaInsets().bottom);
}
