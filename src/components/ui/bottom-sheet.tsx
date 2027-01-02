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
import {
  KeyboardController,
  useKeyboardState,
} from "react-native-keyboard-controller";
import { ScrollView } from "react-native-gesture-handler";
import {
  useSafeAreaFrame,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import { DynamicIcon } from "@/components/dynamic-icon";
import { SheetStateContext } from "@/components/ui/sheet-state";
import { Text } from "@/components/ui/text";
import { triggerHaptic } from "@/lib/haptics";
import { useOverlayHold } from "@/lib/overlays";
import { cn } from "@/lib/utils";
import { onCloseSheets, useSheetUpHold } from "@/stores/open-sheets.store";
import { ICONS, useThemeColors } from "@/theme";
import type { AppIcon } from "@/types";

/** The grab handle's height: 8 above the 5 pt bar, 4 below (see `handleStyle`). */
const HANDLE_HEIGHT = 17;

/** Canvas motion note: sheets spring up with damping 22. */
const SPRING = { damping: 22, stiffness: 220, mass: 1 } as const;

type SheetRefObject = RefObject<BottomSheetModal | null>;

/** The longest a close waits for the keyboard to go. */
const KEYBOARD_WAIT_MS = 600;

/**
 * Bumped by every open and close of a sheet, so a close waiting on the keyboard can tell
 * it's stale.
 */
const sheetMoves = new WeakMap<SheetRefObject, number>();

function nextMove(ref: SheetRefObject): number {
  const move = (sheetMoves.get(ref) ?? 0) + 1;
  sheetMoves.set(ref, move);
  return move;
}

function presentSheet(ref: SheetRefObject) {
  nextMove(ref);
  ref.current?.present();
}

/**
 * Closes a sheet, keyboard first: with the keyboard up, the sheet waits until it has gone
 * (riding down on top of it, as it sits on the keyboard) and only then slides away. Closing
 * both at once left the keyboard covering the screen until the sheet was gone. A close that
 * is still waiting when the sheet is opened again is dropped.
 */
function closeSheet(ref: SheetRefObject) {
  const move = nextMove(ref);
  if (!KeyboardController.isVisible()) {
    ref.current?.close();
    return;
  }
  // If the keyboard's hide event never arrives, close anyway rather than leave the sheet up.
  const timeout = new Promise<void>((resolve) =>
    setTimeout(resolve, KEYBOARD_WAIT_MS),
  );
  void Promise.race([KeyboardController.dismiss(), timeout]).then(() => {
    if (sheetMoves.get(ref) === move) ref.current?.close();
  });
}

/**
 * A ref for a `Sheet` plus its open/close helpers, kept apart so render code never reads the
 * ref: `const [addRef, add] = useSheet(); <Sheet ref={addRef} …/>; add.open()`.
 */
export function useSheet() {
  const ref = useRef<BottomSheetModal>(null);
  const controls = useMemo(
    () => ({
      open: () => presentSheet(ref),
      // close(), not dismiss(): both animate the sheet away and unmount it, but dismiss() is a
      // forced close that gorhom won't let present() interrupt, so a quick re-open was lost.
      close: () => closeSheet(ref),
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
 * Opening it again while the keyboard is still going down (before the sheet moves) keeps it
 * up. Once the sheet has started sliding out, an open waits until it's gone and then opens a
 * fresh one: gorhom can't reliably turn a closing sheet back up (a keyboard event during its
 * close makes it carry on closing, and the autofocused input raises the keyboard). While an
 * open waits, the sheet still counts as closing, so its old content doesn't take focus.
 *
 * A tap that lands just as the close finishes (gorhom is unmounting, so the open doesn't
 * take) is retried once the sheet is gone, but only within `RETRY_OPEN_MS` of the tap:
 * nothing ever opens long after the user stopped tapping.
 */
export function useControlledSheet(isOpen: boolean, onUserClose: () => void) {
  const [ref, controls] = useSheet();
  /** Whether the sheet is (or is heading) up. */
  const shown = useRef(false);
  /** When the last open was asked for (ms), to retry one that landed as a close finished. */
  const openedAt = useRef(0);
  /** The sheet has started sliding out (gorhom is closing it); cleared once it's gone. */
  const [slidingOut, setSlidingOut] = useState(false);
  const slidingOutRef = useRef(false);
  /** An open asked for while the sheet slid out, waiting for it to be gone. */
  const held = useRef(false);
  const latest = useRef({ isOpen, onUserClose });
  useEffect(() => {
    latest.current = { isOpen, onUserClose };
  });

  useEffect(() => {
    if (isOpen && !shown.current) {
      shown.current = true;
      openedAt.current = Date.now();
      if (slidingOutRef.current) held.current = true;
      else controls.open();
    } else if (!isOpen && shown.current) {
      shown.current = false;
      held.current = false;
      controls.close();
    }
  }, [isOpen, controls]);

  return useMemo(
    () => ({
      ref,
      // While the store says closed the sheet is gone or on its way out, so the backdrop lets
      // taps through to the screen (a quick tap on the button can re-open it). It also stays
      // closing while a reopen waits for it to finish sliding out.
      closing: !isOpen || slidingOut,
      onSlideOut: () => {
        slidingOutRef.current = true;
        setSlidingOut(true);
      },
      onCloseStart: () => {
        if (!shown.current) return; // a close the store asked for
        shown.current = false;
        latest.current.onUserClose();
      },
      onDismiss: () => {
        slidingOutRef.current = false;
        setSlidingOut(false);
        if (held.current) {
          // Reopened while it slid out: now it's gone, bring up a fresh one.
          held.current = false;
          if (latest.current.isOpen) {
            openedAt.current = Date.now();
            controls.open();
            return;
          }
        }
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
    [ref, controls, isOpen, slidingOut],
  );
}

/**
 * The scrim behind a sheet; tapping it closes the sheet (`onPress`, which closes it keyboard
 * first, so gorhom's own close-on-press is off). While the sheet is closing (`passThrough`) it
 * still fades out but lets taps through to the screen, so a quick tap on the button that
 * opened it works (gorhom's own backdrop only does once the sheet is gone).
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
        pressBehavior="none"
        style={[props.style, { backgroundColor: colors.scrim }]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close sheet"
          onPress={onPress}
          style={StyleSheet.absoluteFill}
        />
      </BottomSheetBackdrop>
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

/** Back on a sheet that isn't dismissible: swallowed, so the screen behind stays put. */
function ignoreBack() {}

/**
 * The app's bottom sheet (canvas Add expense / Add income / Set budget): a card-coloured sheet
 * with r28 top corners, a 40 × 5 grabber, a title row with a close button, then `children`,
 * then the `actions` row.
 *
 * Sized to its content, up to the space between the status bar and the keyboard (or the
 * bottom of the screen). Past that, `children` scroll while the title row and `actions` stay
 * put, so on a short screen the action row still sits above the keyboard. When an input inside
 * it is focused (use `TextInput`/`AmountInput`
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
  onSlideOut,
  onDismiss,
  closeLabel = "Close",
  onBack,
  backLabel = "Back",
  headerActions,
  scrollKey,
  dismissible = true,
  className,
}: {
  ref: RefObject<BottomSheetModal | null>;
  title: string;
  /** Buttons before the close button, usually `SheetHeaderButton`s (Delete · Edit). */
  headerActions?: ReactNode;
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
  /** gorhom has started sliding the sheet out (any close). */
  onSlideOut?: () => void;
  /** The sheet is gone. */
  onDismiss?: () => void;
  closeLabel?: string;
  /** Change it when `children` become another step, so that step starts scrolled to the top. */
  scrollKey?: string;
  /**
   * False: only the sheet's own actions close it. No close button, and a swipe down, a tap on
   * the backdrop or Back leave it up (Back doesn't reach the screen behind either).
   */
  dismissible?: boolean;
  className?: string;
}) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const frame = useSafeAreaFrame();
  const keyboardVisible = useKeyboardState((s) => s.isVisible);
  const keyboardHeight = useKeyboardState((s) => s.height);
  const bottomPadding = keyboardVisible ? 12 : Math.max(insets.bottom, 12);
  // The tallest the sheet's content can be: it rides on the keyboard and stops at the top inset.
  const maxContentHeight =
    frame.height -
    insets.top -
    HANDLE_HEIGHT -
    (keyboardVisible ? keyboardHeight : 0);
  // Scroll only when the content doesn't fit, so a sheet that fits drags exactly as before.
  const [bodyHeight, setBodyHeight] = useState(0);
  const [bodyContentHeight, setBodyContentHeight] = useState(0);
  const bodyScrolls = bodyContentHeight > bodyHeight + 1;
  const [animatingOut, setClosing] = useState(false);
  const closing = closingProp ?? animatingOut;
  /** How far it has opened, for inputs that focus once it's up (see `TextInput`). */
  const [shown, setShown] = useState<"no" | "opening" | "open">("no");
  useOverlayHold(shown !== "no");
  const isUp = shown !== "no" && !closing;
  useSheetUpHold(isUp);
  // A new presentation each time the sheet stops closing: opened again while it was still
  // sliding away (its content stays mounted), or opened afresh.
  const [presentation, setPresentation] = useState(0);
  const [wasClosing, setWasClosing] = useState(closing);
  if (closing !== wasClosing) {
    setWasClosing(closing);
    if (!closing) setPresentation((n) => n + 1);
  }
  const sheetState = useMemo(
    () => ({
      opening: shown !== "no",
      open: shown === "open",
      closing,
      presentation,
    }),
    [shown, closing, presentation],
  );
  const onCloseStartRef = useRef(onCloseStart);
  useEffect(() => {
    onCloseStartRef.current = onCloseStart;
  });
  const close = () => {
    setClosing(true);
    onCloseStart?.();
    closeSheet(ref);
  };
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });
  useEffect(() => {
    if (!isUp || !dismissible) return;
    return onCloseSheets(() => closeRef.current());
  }, [isUp, dismissible]);
  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <Backdrop
        {...props}
        passThrough={closing}
        onPress={() => {
          if (dismissible) closeRef.current();
        }}
      />
    ),
    [closing, dismissible],
  );

  return (
    <BottomSheetModal
      ref={ref}
      enableDynamicSizing
      enablePanDownToClose={dismissible}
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
        if (leaving) {
          onSlideOut?.();
          onCloseStart?.();
        } else setShown((s) => (s === "no" ? "opening" : s));
      }}
      onChange={(index) => {
        if (index >= 0) setShown("open");
      }}
      onDismiss={() => {
        setClosing(false);
        setShown("no");
        onDismiss?.();
      }}
      topInset={insets.top}
      // NB hero surface without a shadow: 2.5 px ink outline on the top and sides only.
      backgroundStyle={{
        backgroundColor: colors.sheet,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        borderWidth: 2.5,
        borderBottomWidth: 0,
        borderColor: colors.ink,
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
        style={{ paddingBottom: bottomPadding, maxHeight: maxContentHeight }}
      >
        <SheetStateContext value={sheetState}>
          {/* 20 inside the 2.5 px side outlines, so bleeding rows (−20) stop at the outline. */}
          <View
            // Tests find one sheet among several mounted on a screen by its title.
            testID={`sheet:${title}`}
            className={cn("shrink gap-3 px-[22.5px]", className)}
          >
            <View className="flex-row items-center justify-between gap-2">
              {onBack ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={backLabel}
                  hitSlop={4}
                  onPress={() => {
                    triggerHaptic("light");
                    onBack();
                  }}
                  className="-ml-2 size-9 items-center justify-center rounded-chip active:opacity-60"
                >
                  <DynamicIcon {...ICONS.back} size={22} />
                </Pressable>
              ) : null}
              <View className="flex-1 gap-0.5">
                <Text role="heading" className="text-xl font-extrabold">
                  {title}
                </Text>
                {subtitle ? (
                  <Text className="text-xs font-semibold text-muted-foreground">
                    {subtitle}
                  </Text>
                ) : null}
              </View>
              {headerActions}
              {dismissible ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={closeLabel}
                  hitSlop={4}
                  onPress={() => {
                    triggerHaptic("light");
                    close();
                  }}
                  className="size-9 items-center justify-center rounded-chip border-[1.5px] border-ink bg-raised active:opacity-60"
                >
                  <DynamicIcon {...ICONS.close} size={18} />
                </Pressable>
              ) : null}
            </View>
            {/* Back steps out of a second step (All categories, Pick a date) before closing. */}
            <SheetBackHandler
              enabled={!closing}
              onBack={onBack ?? (dismissible ? close : ignoreBack)}
            />
            <ScrollView
              key={scrollKey}
              scrollEnabled={bodyScrolls}
              // A tap anywhere in the sheet keeps the keyboard up. With "handled" a tap on a
              // pressto chip (a native button, not a JS responder) or on blank space blurred the
              // input, and the sheet dropped and rose again. Steps that need it gone dismiss it.
              keyboardShouldPersistTaps="always"
              showsVerticalScrollIndicator={bodyScrolls}
              // Bleed to the sheet's edges so a focus ring or chip shadow isn't clipped.
              style={{ marginHorizontal: -20, flexGrow: 0, flexShrink: 1 }}
              contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}
              onLayout={(e) => setBodyHeight(e.nativeEvent.layout.height)}
              onContentSizeChange={(_w, h) => setBodyContentHeight(h)}
            >
              {children}
            </ScrollView>
            {actions}
          </View>
        </SheetStateContext>
      </BottomSheetView>
    </BottomSheetModal>
  );
}

/**
 * A 36 round-cornered icon button for a sheet's title row, matching its close button (1.5 px
 * ink outline): `neutral` on the raised fill, `destructive` on the soft red one.
 */
export function SheetHeaderButton({
  icon,
  accessibilityLabel,
  onPress,
  variant = "neutral",
}: {
  icon: AppIcon;
  accessibilityLabel: string;
  onPress: () => void;
  variant?: "neutral" | "destructive";
}) {
  const destructive = variant === "destructive";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={4}
      onPress={() => {
        triggerHaptic("light");
        onPress();
      }}
      className={cn(
        "size-9 items-center justify-center rounded-chip border-[1.5px] border-ink active:opacity-60",
        destructive ? "bg-destructive-soft" : "bg-raised",
      )}
    >
      <DynamicIcon
        {...ICONS[icon]}
        size={18}
        className={destructive ? "text-destructive" : undefined}
      />
    </Pressable>
  );
}

/** The sheet's action row: buttons side by side, 10 apart (Save & add another · Save). */
export function SheetActions({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <View className={cn("flex-row gap-2.5 pt-0.5", className)}>{children}</View>
  );
}
