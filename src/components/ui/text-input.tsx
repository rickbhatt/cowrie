import {
  BottomSheetTextInput,
  useBottomSheetInternal,
} from "@gorhom/bottom-sheet";
import { styled } from "nativewind";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ComponentRef,
  type ReactNode,
  type Ref,
} from "react";
import { TextInput as RNTextInput, View } from "react-native";

import { DynamicIcon, type DynamicIconProps } from "@/components/dynamic-icon";
import { useSheetState } from "@/components/ui/sheet-state";
import { cn } from "@/lib/utils";
import { ICONS, useThemeColors } from "@/theme";

const StyledSheetTextInput = styled(BottomSheetTextInput);

export type TextInputRef = ComponentRef<typeof RNTextInput>;

export type TextInputProps = Omit<ComponentProps<typeof RNTextInput>, "ref"> & {
  className?: string;
  ref?: Ref<TextInputRef>;
};

/**
 * `autoFocus` for an input in a sheet. React Native's own autoFocus fires as the content
 * mounts, while gorhom is still setting the sheet up, and Android then often drops the focus
 * or the keyboard. Instead the input focuses itself once the sheet starts sliding up (it rises
 * with the keyboard), and once more if no field has focus by the time the sheet comes to rest.
 * An input mounted into a sheet that's already up (a second step) focuses straight away.
 * Never while the sheet is closing, and never by blurring first.
 *
 * Runs once per presentation of the sheet, not per mount: a sheet opened again while it was
 * still closing keeps this input mounted (and the close took its focus).
 *
 * Whether it applies is read once at mount, like React Native's autoFocus. Returns whether
 * it is handling it, in which case the native autoFocus must stay off.
 */
function useSheetAutoFocus(
  autoFocus: boolean | undefined,
  inputRef: { current: TextInputRef | null },
): boolean {
  const sheet = useSheetState();
  const [handled] = useState(autoFocus === true && sheet !== null);
  /** The presentation each step last ran for. */
  const done = useRef({ opening: -1, open: -1 });
  const opening = sheet?.opening ?? false;
  const open = sheet?.open ?? false;
  const closing = sheet?.closing ?? false;
  const presentation = sheet?.presentation ?? 0;

  useEffect(() => {
    if (!handled || closing || !opening) return;
    if (done.current.opening === presentation) return;
    done.current.opening = presentation;
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [handled, opening, closing, presentation, inputRef]);

  useEffect(() => {
    if (!handled || closing || !open) return;
    if (done.current.open === presentation) return;
    done.current.open = presentation;
    // Unless it already has focus, or the user has moved to another field.
    const input = inputRef.current;
    if (input && RNTextInput.State.currentlyFocusedInput() === null) {
      input.focus();
    }
  }, [handled, open, closing, presentation, inputRef]);

  return handled;
}

/**
 * A TextInput that uses the bottom sheet's input inside a sheet (so the sheet rides on the
 * keyboard) and React Native's elsewhere. Manrope, foreground text, brand caret.
 */
export function TextInput({ className, ref, ...props }: TextInputProps) {
  const inSheet = useBottomSheetInternal(true) !== null;
  const colors = useThemeColors();
  const Input = inSheet ? StyledSheetTextInput : RNTextInput;

  const inputRef = useRef<TextInputRef | null>(null);
  const setRefs = useCallback(
    (instance: TextInputRef | null) => {
      inputRef.current = instance;
      if (typeof ref === "function") ref(instance);
      else if (ref) ref.current = instance;
    },
    [ref],
  );
  const sheetFocuses = useSheetAutoFocus(props.autoFocus, inputRef);

  return (
    <Input
      // The sheet's input forwards to a gesture-handler TextInput with the same instance API.
      ref={setRefs as never}
      placeholderTextColor={colors.mutedForeground}
      selectionColor={colors.brand}
      cursorColor={colors.brand}
      className={cn("p-0 font-sans text-foreground", className)}
      {...props}
      autoFocus={sheetFocuses ? false : props.autoFocus}
    />
  );
}

/**
 * A filled single-line field with a leading icon (canvas note field: 44, r14, raised; search
 * field: `size="lg"`, 48, r16, field colour).
 */
export function TextField({
  icon = ICONS.note,
  size = "md",
  className,
  inputClassName,
  trailing,
  ...props
}: TextInputProps & {
  icon?: Pick<DynamicIconProps, "family" | "name">;
  size?: "md" | "lg";
  inputClassName?: string;
  /** After the input, e.g. a clear button. */
  trailing?: ReactNode;
}) {
  const lg = size === "lg";
  return (
    <View
      className={cn(
        "flex-row items-center gap-2.5 px-3.5",
        lg
          ? "h-12 rounded-button bg-field"
          : "h-11 rounded-icon-button bg-raised",
        className,
      )}
    >
      <DynamicIcon
        {...(icon as DynamicIconProps)}
        size={lg ? 18 : 16}
        className="text-muted-foreground"
      />
      <TextInput
        className={cn(
          "h-full flex-1 font-semibold",
          lg ? "text-[15px]" : "text-sm",
          inputClassName,
        )}
        {...props}
      />
      {trailing}
    </View>
  );
}
