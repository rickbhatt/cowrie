import * as AlertDialogPrimitive from "@rn-primitives/alert-dialog";
import type { VariantProps } from "class-variance-authority";
import * as React from "react";
import { Platform, View, type ViewProps } from "react-native";
import { FadeIn, FadeOut, ReduceMotion } from "react-native-reanimated";
import { FullWindowOverlay as RNFullWindowOverlay } from "react-native-screens";

import { buttonLabelVariants, buttonVariants } from "@/components/ui/button";
import { HardPressable } from "@/components/ui/hard-pressable";
import { NativeOnlyAnimatedView } from "@/components/ui/native-only-animated-view";
import { TextClassContext } from "@/components/ui/text";
import { OverlayHold } from "@/lib/overlays";
import { cn } from "@/lib/utils";
import type { HardShadowLevel } from "@/types";

/*
 * react-native-reusables Alert Dialog (nativewind), styled from the tokens: a plain card (r18)
 * over the scrim, a 20 ExtraBold title, 16 muted copy, and 52-tall bold-level buttons side by
 * side (NB "Confirm dialogs" board: Cancel at the tertiary level, 1.5 px outline and 2 px
 * shadow; the action at the bold level, 2 px outline and 3 px shadow; pass
 * `variant="destructive"` for a red Delete). Both press like every other NB button.
 */

const AlertDialog = AlertDialogPrimitive.Root;

const AlertDialogTrigger = AlertDialogPrimitive.Trigger;

const AlertDialogPortal = AlertDialogPrimitive.Portal;

const FullWindowOverlay =
  Platform.OS === "ios" ? RNFullWindowOverlay : React.Fragment;

function AlertDialogOverlay({
  className,
  children,
  ...props
}: Omit<
  React.ComponentProps<typeof AlertDialogPrimitive.Overlay>,
  "asChild"
> & {
  children?: React.ReactNode;
}) {
  return (
    <FullWindowOverlay>
      <AlertDialogPrimitive.Overlay
        className={cn(
          "absolute inset-0 z-50 items-center justify-center bg-scrim p-2",
          className,
        )}
        {...props}
        asChild={Platform.OS !== "web"}
      >
        <NativeOnlyAnimatedView
          entering={FadeIn.duration(180).reduceMotion(ReduceMotion.System)}
          exiting={FadeOut.duration(150).reduceMotion(ReduceMotion.System)}
          as="Pressable"
        >
          <>{children}</>
        </NativeOnlyAnimatedView>
      </AlertDialogPrimitive.Overlay>
    </FullWindowOverlay>
  );
}

function AlertDialogContent({
  className,
  portalHost,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Content> & {
  portalHost?: string;
}) {
  return (
    <AlertDialogPortal hostName={portalHost}>
      <OverlayHold />
      <AlertDialogOverlay>
        <AlertDialogPrimitive.Content
          className={cn(
            // NB "Delete this expense?" board: a plain card over the scrim; the buttons carry
            // the hard shadows.
            "z-50 w-full max-w-[calc(100%-1rem)] gap-2.5 rounded-card bg-card px-6 pt-6 pb-[22px]",
            className,
          )}
          {...props}
        />
      </AlertDialogOverlay>
    </AlertDialogPortal>
  );
}

function AlertDialogHeader({ className, ...props }: ViewProps) {
  return <View className={cn("gap-2", className)} {...props} />;
}

function AlertDialogFooter({ className, ...props }: ViewProps) {
  return (
    <View className={cn("mt-3.5 flex-row gap-2.5", className)} {...props} />
  );
}

function AlertDialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Title>) {
  return (
    <AlertDialogPrimitive.Title
      className={cn(
        "font-sans text-xl font-extrabold text-foreground",
        className,
      )}
      {...props}
    />
  );
}

function AlertDialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Description>) {
  return (
    <AlertDialogPrimitive.Description
      className={cn(
        "font-sans text-base leading-[23px] text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}

/*
 * A label as wide as its button. Sized to its text, Android can measure it a hair too narrow
 * and wrap the last word out of sight ("Turn off" showed as "Turn").
 */
const LABEL_WIDTH = "w-full text-center";

type ActionVariant = VariantProps<typeof buttonVariants>["variant"];

function AlertDialogAction({
  className,
  variant = "default",
  level = "bold",
  children,
  ...props
}: Omit<
  React.ComponentProps<typeof AlertDialogPrimitive.Action>,
  "asChild" | "children"
> & {
  variant?: ActionVariant;
  /** The shadow; "accent" for a lone primary button (Goals' Got it). */
  level?: HardShadowLevel;
  children?: React.ReactNode;
}) {
  return (
    <TextClassContext.Provider
      value={cn(buttonLabelVariants({ variant, size: "action" }), LABEL_WIDTH)}
    >
      <AlertDialogPrimitive.Action asChild {...props}>
        <HardPressable
          level={level}
          className={cn(
            buttonVariants({ variant, size: "action" }),
            "flex-1",
            className,
          )}
        >
          {children}
        </HardPressable>
      </AlertDialogPrimitive.Action>
    </TextClassContext.Provider>
  );
}

function AlertDialogCancel({
  className,
  children,
  ...props
}: Omit<
  React.ComponentProps<typeof AlertDialogPrimitive.Cancel>,
  "asChild" | "children"
> & {
  children?: React.ReactNode;
}) {
  return (
    <TextClassContext.Provider
      value={cn(
        buttonLabelVariants({ variant: "tertiary", size: "action" }),
        LABEL_WIDTH,
      )}
    >
      <AlertDialogPrimitive.Cancel asChild {...props}>
        <HardPressable
          level="subtle"
          className={cn(
            buttonVariants({ variant: "tertiary", size: "action" }),
            "flex-1",
            className,
          )}
        >
          {children}
        </HardPressable>
      </AlertDialogPrimitive.Cancel>
    </TextClassContext.Provider>
  );
}

export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogOverlay,
  AlertDialogPortal,
  AlertDialogTitle,
  AlertDialogTrigger,
};
