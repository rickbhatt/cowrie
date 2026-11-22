import {
  BottomSheetTextInput,
  useBottomSheetInternal,
} from "@gorhom/bottom-sheet";
import { styled } from "nativewind";
import {
  startTransition,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ComponentRef,
  type ReactNode,
  type Ref,
} from "react";
import {
  TextInput as RNTextInput,
  View,
  type TextInputChangeEvent,
} from "react-native";

import { DynamicIcon, type DynamicIconProps } from "@/components/dynamic-icon";
import { useSheetState } from "@/components/ui/sheet-state";
import { setNativeText } from "@/lib/native-text";
import { cn } from "@/lib/utils";
import { ICONS, useThemeColors } from "@/theme";

const StyledSheetTextInput = styled(BottomSheetTextInput);

export type TextInputRef = ComponentRef<typeof RNTextInput>;

export type TextInputProps = Omit<ComponentProps<typeof RNTextInput>, "ref"> & {
  className?: string;
  ref?: Ref<TextInputRef>;
  /**
   * Reformats what was typed (e.g. Indian grouping). The field shows the result straight
   * away, and `onChangeText` gets it instead of the raw text.
   */
  format?: (raw: string) => string;
  /**
   * Called when the field is about to measure itself again after `value` changed from outside
   * (not after formatting a keystroke), in the same render, so a parent can animate the move
   * (the amount field glides back to the centre).
   */
  onRemeasure?: () => void;
};

/**
 * Lets the native field own its text while the screen still passes `value`.
 *
 * A controlled `value` drops keystrokes: each one re-renders the screen (a whole sheet), and
 * when typing outpaces that, React writes the older `value` back over letters typed in
 * between (tested on a device: fast taps kept "11" of "15551"). Instead the field mounts with
 * the first `value` as its default text and is only written to when it must: when `format`
 * changes the text, and when `value` changes from outside (a sheet clearing its form, or
 * loading an entry to edit). `onChangeText` runs as a transition, so the re-render yields to
 * the next keystroke.
 *
 * Returns the props for React Native's TextInput in place of `value`/`onChangeText`/`onChange`.
 */
function useNativeOwnedText(
  {
    value,
    format,
    onChangeText,
    onChange,
    onRemeasure,
  }: Pick<
    TextInputProps,
    "value" | "format" | "onChangeText" | "onChange" | "onRemeasure"
  >,
  inputRef: { current: TextInputRef | null },
): Pick<
  TextInputProps,
  "defaultValue" | "onChangeText" | "onChange" | "selectTextOnFocus"
> | null {
  const owned = value !== undefined;
  /**
   * The text the field mounts with. It must not follow `value`: React Native passes
   * `defaultValue` to native as the text, so a changing one is a controlled write in disguise.
   */
  const [initialText] = useState(value);
  /** What the native field shows right now. */
  const nativeText = useRef(value ?? "");
  /**
   * Texts reported through `onChangeText` that `value` hasn't caught up with yet. While
   * typing, `value` trails the field; seeing one of these is that lag, not a new value.
   */
  const reported = useRef<string[]>([]);
  /** The latest keystroke's event count from native. */
  const eventCount = useRef(0);
  const { toggle: remeasureToggle, schedule: scheduleRemeasure } =
    useRemeasureAfterWrite(onRemeasure);

  /**
   * Shows `text` in the native field, as of the keystroke numbered `atEvent`. Native applies a
   * text write only with that count, and ignores it if more was typed since (the next
   * keystroke formats again), so a write can't drop letters.
   */
  const writeNative = useCallback(
    (text: string, fromOutside: boolean, atEvent = eventCount.current) => {
      nativeText.current = text;
      setNativeText(inputRef.current, text, atEvent);
      scheduleRemeasure(fromOutside);
    },
    [inputRef, scheduleRemeasure],
  );

  // A value set from outside: show it. One the field reported itself is only the screen
  // catching up with typing, so leave the field alone.
  useLayoutEffect(() => {
    if (value === undefined) return;
    const echo = reported.current.lastIndexOf(value);
    if (echo !== -1) {
      reported.current = reported.current.slice(echo + 1);
      return;
    }
    reported.current = [];
    if (value !== nativeText.current) writeNative(value, true);
  }, [value, writeNative]);

  if (!owned) return null;
  return {
    defaultValue: initialText,
    selectTextOnFocus: remeasureToggle,
    // React Native calls onChange (with the keystroke's count) just before onChangeText.
    onChange: (event: TextInputChangeEvent) => {
      eventCount.current = event.nativeEvent.eventCount;
      onChange?.(event);
    },
    onChangeText: (raw: string) => {
      const text = format ? format(raw) : raw;
      if (text === raw) nativeText.current = raw;
      else writeNative(text, false);
      reported.current.push(text);
      if (onChangeText) {
        startTransition(() => {
          onChangeText(text);
        });
      }
    },
  };
}

/**
 * Makes the field measure itself again after a text write, so an input sized by its text
 * (the amount field) fits the new text.
 *
 * A write from JS (`setNativeText`) updates the native text, but on Android it doesn't tell
 * the shadow tree, which only re-measures the field when native reports typing. So clearing
 * a long amount left the field at the old amount's width, the empty field's caret and "0"
 * at its left end and the "₹" pushed left (tested on a device). Re-measuring from outside
 * React (`setNativeProps`) doesn't hold: React's next commit lays out its own copy of the
 * field, still at the old width. So this re-renders the field instead, flipping a prop that
 * changes nothing on screen (`selectTextOnFocus` between `undefined` and its default,
 * `false`), and any change of props makes Fabric measure the field again.
 *
 * The re-render waits two frames, until native has run the queued write; measured before
 * that, the field would still have the old text. Several writes in a row re-render once.
 * If any of them came from outside, `onRemeasure` runs in that render's batch.
 */
function useRemeasureAfterWrite(onRemeasure: (() => void) | undefined) {
  const [toggle, setToggle] = useState<false | undefined>(undefined);
  const frames = useRef<number[]>([]);
  /** Whether a write waiting to be measured came from outside. */
  const outside = useRef(false);
  const onRemeasureRef = useRef(onRemeasure);
  useLayoutEffect(() => {
    onRemeasureRef.current = onRemeasure;
  });

  const cancel = useCallback(() => {
    frames.current.forEach(cancelAnimationFrame);
    frames.current = [];
  }, []);

  const schedule = useCallback(
    (fromOutside: boolean) => {
      cancel();
      if (fromOutside) outside.current = true;
      frames.current.push(
        requestAnimationFrame(() => {
          frames.current = [
            requestAnimationFrame(() => {
              frames.current = [];
              setToggle((t) => (t === undefined ? false : undefined));
              if (outside.current) {
                outside.current = false;
                onRemeasureRef.current?.();
              }
            }),
          ];
        }),
      );
    },
    [cancel],
  );

  useEffect(() => cancel, [cancel]);

  return { toggle, schedule };
}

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
 * keyboard) and React Native's elsewhere. Manrope, foreground text, brand caret. With `value`
 * the native field still owns its text, so fast typing isn't lost (see `useNativeOwnedText`).
 */
export function TextInput({
  className,
  ref,
  value,
  format,
  onChangeText,
  onChange,
  onRemeasure,
  ...props
}: TextInputProps) {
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
  const text = useNativeOwnedText(
    { value, format, onChangeText, onChange, onRemeasure },
    inputRef,
  ) ?? { onChangeText, onChange };

  return (
    <Input
      // The sheet's input forwards to a gesture-handler TextInput with the same instance API.
      ref={setRefs as never}
      placeholderTextColor={colors.mutedForeground}
      selectionColor={colors.brand}
      cursorColor={colors.brand}
      className={cn("p-0 font-sans text-foreground", className)}
      {...props}
      {...text}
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
