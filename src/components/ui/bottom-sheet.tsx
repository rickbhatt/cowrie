import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetView,
  type BottomSheetBackdropProps,
} from "@gorhom/bottom-sheet";
import { useMemo, useRef, type ReactNode, type RefObject } from "react";
import { Pressable, View } from "react-native";
import { useKeyboardState } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DynamicIcon } from "@/components/dynamic-icon";
import { Text } from "@/components/ui/text";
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
      close: () => ref.current?.dismiss(),
    }),
    [],
  );
  return [ref, controls] as const;
}

function Backdrop(props: BottomSheetBackdropProps) {
  const colors = useThemeColors();
  return (
    <BottomSheetBackdrop
      {...props}
      appearsOnIndex={0}
      disappearsOnIndex={-1}
      opacity={1}
      pressBehavior="close"
      style={[props.style, { backgroundColor: colors.scrim }]}
    />
  );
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
  children,
  actions,
  onDismiss,
  closeLabel = "Close",
  className,
}: {
  ref: RefObject<BottomSheetModal | null>;
  title: string;
  children?: ReactNode;
  /** Usually a `SheetActions` row of buttons. */
  actions?: ReactNode;
  onDismiss?: () => void;
  closeLabel?: string;
  className?: string;
}) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const keyboardVisible = useKeyboardState((s) => s.isVisible);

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
      backdropComponent={Backdrop}
      onDismiss={onDismiss}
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
          <View className="flex-row items-center justify-between">
            <Text role="heading" className="text-lg font-extrabold">
              {title}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={closeLabel}
              hitSlop={4}
              onPress={() => ref.current?.dismiss()}
              className="size-9 items-center justify-center rounded-chip bg-raised active:opacity-60"
            >
              <DynamicIcon {...ICONS.close} size={18} />
            </Pressable>
          </View>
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
