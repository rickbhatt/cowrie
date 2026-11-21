import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetView,
  type BottomSheetBackdropProps,
} from "@gorhom/bottom-sheet";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { BackHandler, Pressable, StyleSheet, View } from "react-native";
import { useKeyboardState } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DynamicIcon } from "@/components/dynamic-icon";
import { Text } from "@/components/ui/text";
import { triggerHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import { ICONS, useThemeColors } from "@/theme";

/** Canvas motion note: sheets spring up with damping 22. */
const SPRING = { damping: 22, stiffness: 220, mass: 1 } as const;

export type SheetRef = BottomSheetModal;

/**
 * A ref for a `Sheet` plus its open/close helpers, kept apart so render code never reads the
 * ref: `const [addRef, add] = useSheet(); <Sheet ref={addRef} …/>; add.open()`.
 */
export function useSheet() {
  const ref = useRef<BottomSheetModal>(null);
  const controls = useMemo(
    () => ({
      open: () => ref.current?.present(),
      // close(), not dismiss(): both animate the sheet away and unmount it, but dismiss() is a
      // forced close that gorhom won't let present() interrupt, so a quick re-open was lost.
      close: () => ref.current?.close(),
    }),
    [],
  );
  return [ref, controls] as const;
}

/** How recent an open that didn't take must be for it to be retried. */
const RETRY_OPEN_MS = 400;

/**
 * Shows a `Sheet` while `isOpen` is true, for sheets driven by a store. When the user closes
 * it (close button, backdrop, swipe) `onUserClose` runs as the sheet starts to leave, so the
 * store is already closed and the next tap can open it again.
 *
 * Opening it again while it's still closing turns it straight back up. A tap that lands just
 * as the close finishes (gorhom is unmounting, so the open doesn't take) is retried once the
 * sheet is gone, but only within `RETRY_OPEN_MS` of the tap: nothing ever opens long after
 * the user stopped tapping.
 */
export function useControlledSheet(isOpen: boolean, onUserClose: () => void) {
  const [ref, controls] = useSheet();
  /** Whether the sheet is (or is heading) up. */
  const shown = useRef(false);
  /** When the last open was asked for (ms), to retry one that landed as a close finished. */
  const openedAt = useRef(0);
  const latest = useRef({ isOpen, onUserClose });
  useEffect(() => {
    latest.current = { isOpen, onUserClose };
  });

  useEffect(() => {
    if (isOpen && !shown.current) {
      shown.current = true;
      openedAt.current = Date.now();
      controls.open();
    } else if (!isOpen && shown.current) {
      shown.current = false;
      controls.close();
    }
  }, [isOpen, controls]);

  return useMemo(
    () => ({
      ref,
      // While the store says closed the sheet is gone or on its way out, so the backdrop lets
      // taps through to the screen (a quick tap on the button can re-open it).
      closing: !isOpen,
      onCloseStart: () => {
        if (!shown.current) return; // a close the store asked for
        shown.current = false;
        latest.current.onUserClose();
      },
      onDismiss: () => {
        shown.current = false;
        if (!latest.current.isOpen) return;
        // An open that didn't take. Just tapped: open it now. Otherwise the user has moved on,
        // so bring the store in line instead.
        if (Date.now() - openedAt.current < RETRY_OPEN_MS) {
          shown.current = true;
          openedAt.current = Date.now();
          controls.open();
        } else {
          latest.current.onUserClose();
        }
      },
    }),
    [ref, controls, isOpen],
  );
}

/**
 * The scrim behind a sheet; tapping it closes the sheet. While the sheet is closing
 * (`passThrough`) it still fades out but lets taps through to the screen, so a quick tap on
 * the button that opened it works (gorhom's own backdrop only does once the sheet is gone).
 */
function Backdrop({
  passThrough,
  onPress,
  ...props
}: BottomSheetBackdropProps & { passThrough: boolean; onPress: () => void }) {
  const colors = useThemeColors();
  return (
    <View
      pointerEvents={passThrough ? "none" : "box-none"}
      style={StyleSheet.absoluteFill}
    >
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        opacity={1}
        pressBehavior="close"
        onPress={onPress}
        style={[props.style, { backgroundColor: colors.scrim }]}
      />
    </View>
  );
}

/**
 * Android's back button/gesture while a sheet is up: steps the sheet back, or closes it, and
 * never reaches the screen behind. Rendered inside the sheet's content, so it's only listening
 * while the sheet is presented. Android calls the newest listener first, so a sheet over a
 * sheet, or a dialog/menu over a sheet (they listen when they open), handles back first.
 *
 * While the sheet is closing (`enabled` false) its content is still mounted, but back passes
 * through to the screen, so a quick back right after closing still navigates.
 */
function SheetBackHandler({
  onBack,
  enabled,
}: {
  onBack: () => void;
  enabled: boolean;
}) {
  const latest = useRef({ onBack, enabled });
  useEffect(() => {
    latest.current = { onBack, enabled };
  });
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (!latest.current.enabled) return false;
        latest.current.onBack();
        return true;
      },
    );
    return () => subscription.remove();
  }, []);
  return null;
}

/**
 * The app's bottom sheet (canvas Add expense / Add income / Set budget): a card-coloured sheet
 * with r28 top corners, a 40 × 5 grabber, a title row with a close button, then `children`,
 * then the `actions` row.
 *
 * Sized to its content. When an input inside it is focused (use `TextInput`/`AmountInput`
 * from the UI kit, which switch to the sheet-aware input) the sheet rides on top of the
 * system keyboard, so the action row sits directly above it.
 *
 * Needs `BottomSheetModalProvider` and `KeyboardProvider` above it (root layout).
 */
export function Sheet({
  ref,
  title,
  subtitle,
  children,
  actions,
  closing: closingProp,
  onCloseStart,
  onDismiss,
  closeLabel = "Close",
  onBack,
  backLabel = "Back",
  className,
}: {
  ref: RefObject<BottomSheetModal | null>;
  title: string;
  /** Shows a back button before the title, for a sheet that swaps in a second step. */
  onBack?: () => void;
  backLabel?: string;
  /** A muted line under the title ("Starts on the 25th · newest first"). */
  subtitle?: string;
  children?: ReactNode;
  /** Usually a `SheetActions` row of buttons. */
  actions?: ReactNode;
  /**
   * The sheet is closing, so the backdrop lets taps through. `useControlledSheet` passes it.
   * Without it the sheet works it out from its animation, which misses a close that is
   * reversed half-way (gorhom sends no event for going back up).
   */
  closing?: boolean;
  /**
   * The user started closing the sheet (backdrop, close button or swipe). Called before the
   * sheet moves: gorhom's onAnimate is skipped when the sheet is closed before its opening
   * animation has fully settled.
   */
  onCloseStart?: () => void;
  /** The sheet is gone. */
  onDismiss?: () => void;
  closeLabel?: string;
  className?: string;
}) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const keyboardVisible = useKeyboardState((s) => s.isVisible);
  const [animatingOut, setClosing] = useState(false);
  const closing = closingProp ?? animatingOut;
  const onCloseStartRef = useRef(onCloseStart);
  useEffect(() => {
    onCloseStartRef.current = onCloseStart;
  });
  const close = () => {
    setClosing(true);
    onCloseStart?.();
    ref.current?.close();
  };
  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <Backdrop
        {...props}
        passThrough={closing}
        onPress={() => onCloseStartRef.current?.()}
      />
    ),
    [closing],
  );

  return (
    <BottomSheetModal
      ref={ref}
      enableDynamicSizing
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      // KeyboardProvider keeps the window from resizing, so the sheet lifts itself.
      android_keyboardInputMode="adjustPan"
      enableBlurKeyboardOnGesture
      animationConfigs={SPRING}
      backdropComponent={renderBackdrop}
      onAnimate={(_from, to) => {
        const leaving = to === -1;
        setClosing(leaving);
        if (leaving) onCloseStart?.();
      }}
      onDismiss={() => {
        setClosing(false);
        onDismiss?.();
      }}
      topInset={insets.top}
      backgroundStyle={{
        backgroundColor: colors.card,
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
      }}
      handleStyle={{ paddingTop: 8, paddingBottom: 4 }}
      handleIndicatorStyle={{
        width: 40,
        height: 5,
        borderRadius: 999,
        backgroundColor: colors.grabber,
      }}
      accessibilityLabel={title}
    >
      <BottomSheetView
        // Above the keyboard the action row sits 12 from it; otherwise clear the home bar.
        style={{
          paddingBottom: keyboardVisible ? 12 : Math.max(insets.bottom, 12),
        }}
      >
        <View className={cn("gap-3 px-5", className)}>
          <View className="flex-row items-center justify-between gap-2">
            {onBack ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={backLabel}
                hitSlop={4}
                onPressIn={() => triggerHaptic("light")}
                onPress={onBack}
                className="-ml-2 size-9 items-center justify-center rounded-chip active:opacity-60"
              >
                <DynamicIcon {...ICONS.back} size={22} />
              </Pressable>
            ) : null}
            <View className="flex-1 gap-0.5">
              <Text role="heading" className="text-lg font-extrabold">
                {title}
              </Text>
              {subtitle ? (
                <Text className="text-xs font-semibold text-muted-foreground">
                  {subtitle}
                </Text>
              ) : null}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={closeLabel}
              hitSlop={4}
              onPressIn={() => triggerHaptic("light")}
              onPress={close}
              className="size-9 items-center justify-center rounded-chip bg-raised active:opacity-60"
            >
              <DynamicIcon {...ICONS.close} size={18} />
            </Pressable>
          </View>
          {/* Back steps out of a second step (All categories, Pick a date) before closing. */}
          <SheetBackHandler enabled={!closing} onBack={onBack ?? close} />
          {children}
          {actions}
        </View>
      </BottomSheetView>
    </BottomSheetModal>
  );
}

/** The sheet's action row: buttons side by side, 8 apart (Save & add another · Save). */
export function SheetActions({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <View className={cn("flex-row gap-2 pt-0.5", className)}>{children}</View>
  );
}
