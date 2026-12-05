import * as DropdownMenuPrimitive from "@rn-primitives/dropdown-menu";
import * as React from "react";
import {
  Dimensions,
  Platform,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { FadeIn, FadeOut, ReduceMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FullWindowOverlay as RNFullWindowOverlay } from "react-native-screens";

import { NativeOnlyAnimatedView } from "@/components/ui/native-only-animated-view";
import { Text, TextClassContext } from "@/components/ui/text";
import { OverlayHold } from "@/lib/overlays";
import { cn } from "@/lib/utils";
import { menuShadow, useColorScheme } from "@/theme";

/*
 * react-native-reusables Dropdown Menu (nativewind), trimmed to the parts the app uses and
 * styled from the tokens: a popover card (r16, pop shadow) with 44-tall items in 15 Bold.
 * Lucide icons are left out; items take a `DynamicIcon` as a child, which picks up the
 * item's text colour through TextClassContext.
 */

const DropdownMenu = DropdownMenuPrimitive.Root;

const DropdownMenuTrigger = DropdownMenuPrimitive.Trigger;

const DropdownMenuGroup = DropdownMenuPrimitive.Group;

const FullWindowOverlay =
  Platform.OS === "ios" ? RNFullWindowOverlay : React.Fragment;

/** Space kept between the menu and the screen's edges or bars. */
const EDGE_GAP = 8;

/**
 * The menu card. Without a `side` it opens below its trigger when it fits above the bottom
 * inset and above the trigger otherwise (the primitive only clamps, which would cover the
 * trigger's row). `insets` default to the safe area; pass more for bars drawn over the
 * screen, e.g. the tab bar.
 */
function DropdownMenuContent({
  className,
  overlayClassName,
  overlayStyle,
  portalHost,
  side,
  sideOffset = 4,
  insets,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Content> & {
  overlayStyle?: StyleProp<ViewStyle>;
  overlayClassName?: string;
  portalHost?: string;
}) {
  const safe = useSafeAreaInsets();
  const { triggerPosition, contentLayout } =
    DropdownMenuPrimitive.useRootContext();
  const edges = {
    top: insets?.top ?? safe.top + EDGE_GAP,
    bottom: insets?.bottom ?? safe.bottom + EDGE_GAP,
    left: insets?.left ?? EDGE_GAP,
    right: insets?.right ?? EDGE_GAP,
  };
  const scheme = useColorScheme();
  // The primitive positions against the whole screen, so measure space the same way.
  const screenHeight = Dimensions.get("screen").height;
  const fitsBelow =
    !triggerPosition ||
    !contentLayout ||
    triggerPosition.pageY +
      triggerPosition.height +
      sideOffset +
      contentLayout.height <=
      screenHeight - edges.bottom;

  return (
    <DropdownMenuPrimitive.Portal hostName={portalHost}>
      <OverlayHold />
      <FullWindowOverlay>
        <DropdownMenuPrimitive.Overlay
          style={Platform.select({
            web: overlayStyle ?? undefined,
            native: overlayStyle
              ? StyleSheet.flatten([
                  StyleSheet.absoluteFill,
                  overlayStyle as typeof StyleSheet.absoluteFill,
                ])
              : StyleSheet.absoluteFill,
          })}
          className={overlayClassName}
          asChild={Platform.OS !== "web"}
        >
          <NativeOnlyAnimatedView
            entering={FadeIn.duration(120).reduceMotion(ReduceMotion.System)}
            exiting={FadeOut.duration(100).reduceMotion(ReduceMotion.System)}
            as="Pressable"
          >
            <TextClassContext.Provider value="text-popover-foreground">
              <DropdownMenuPrimitive.Content
                className={cn(
                  "min-w-[168px] overflow-hidden rounded-2xl border-ink bg-popover p-1.5",
                  // Light: 1.5 ink outline; dark keeps the bold 2 px one.
                  scheme === "light" ? "border-[1.5px]" : "border-2",
                  className,
                )}
                // The menu shadow token (NativeWind shadow classes don't reach native).
                style={{ boxShadow: menuShadow(scheme) }}
                side={side ?? (fitsBelow ? "bottom" : "top")}
                sideOffset={sideOffset}
                insets={edges}
                {...props}
              />
            </TextClassContext.Provider>
          </NativeOnlyAnimatedView>
        </DropdownMenuPrimitive.Overlay>
      </FullWindowOverlay>
    </DropdownMenuPrimitive.Portal>
  );
}

function DropdownMenuItem({
  className,
  variant,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Item> & {
  className?: string;
  variant?: "default" | "destructive";
}) {
  return (
    <TextClassContext.Provider
      value={cn(
        "text-[15px] font-bold text-popover-foreground select-none",
        variant === "destructive" && "text-destructive",
      )}
    >
      <DropdownMenuPrimitive.Item
        className={cn(
          "group relative h-11 flex-row items-center gap-2.5 rounded-xl px-3 active:bg-accent",
          variant === "destructive" && "active:bg-destructive-soft",
          props.disabled && "opacity-50",
          className,
        )}
        {...props}
      />
    </TextClassContext.Provider>
  );
}

function DropdownMenuLabel({
  className,
  children,
  ...props
}: Omit<
  React.ComponentProps<typeof DropdownMenuPrimitive.Label>,
  "children"
> & {
  children: string;
}) {
  return (
    <DropdownMenuPrimitive.Label asChild {...props}>
      <Text
        className={cn(
          "px-3 pt-1.5 pb-1 text-xs font-bold text-muted-foreground",
          className,
        )}
        numberOfLines={1}
      >
        {children}
      </Text>
    </DropdownMenuPrimitive.Label>
  );
}

function DropdownMenuSeparator({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Separator>) {
  return (
    <DropdownMenuPrimitive.Separator
      className={cn("-mx-1.5 my-1 h-px bg-hairline", className)}
      {...props}
    />
  );
}

export {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
};
