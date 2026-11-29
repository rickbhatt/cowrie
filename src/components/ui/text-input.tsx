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
  type ReactNode,
} from "react";
import {
  TextInput as RNTextInput,
  View,
  type TextInputChangeEvent,
} from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import { useSheetState } from "@/components/ui/sheet-state";
import { setNativeText } from "@/lib/native-text";
import { cn } from "@/lib/utils";
import { ICONS, useThemeColors } from "@/theme";
import type { DynamicIconProps, TextInputProps, TextInputRef } from "@/types";

const StyledSheetTextInput = styled(BottomSheetTextInput);

/** A write of a `value` set from outside: the text it replaced, and as of which keystroke. */
type OutsideWrite = { from: string; to: string; atEvent: number };

/**
 * The text a keystroke meant, given the last outside write before it.
 *
 * Native turns down a write if a keystroke reached it first (its event count is newer). That
 * keystroke can come after the user asked for the write: tap Save & add another, then the
 * next amount's first digit while the save is still running, and native typed it onto the old
 * amount ("266" + "2" = "2662") and kept that instead of clearing. Such a keystroke's text
 * starts with the replaced text and adds to it: put what was added on top of the written text
 * instead ("2"). A keystroke on top of the written text is left alone. When both fit, the
 * longer one decides (an empty field matches anything).
 */
export function replayOnto(raw: string, { from, to }: OutsideWrite): string {
  const turnedDown = raw.length > from.length && raw.startsWith(from);
  const tookIt = raw.startsWith(to);
  if (turnedDown && (!tookIt || from.length > to.length)) {
    return to + raw.slice(from.length);
  }
  return raw;
}

/** Grouping commas: the characters a format adds and drops as the digits change. */
const isKept = (ch: string) => ch !== ",";

function countKept(text: string): number {
  let n = 0;
  for (const ch of text) if (isKept(ch)) n += 1;
  return n;
}

/**
 * Where the caret goes once a keystroke's text is formatted: after the edit, with as many
 * characters after it (commas aside) as before formatting. Native would keep the caret's old
 * index while commas came and went, so deleting the "2" of "1,234.5" left it inside "13|4.5"
 * instead of "1|34.5". The edit is where `before` and `raw` differ; the caret sits at its end.
 */
export function caretAfterFormat(
  before: string,
  raw: string,
  formatted: string,
): number {
  let prefix = 0;
  const shorter = Math.min(before.length, raw.length);
  while (prefix < shorter && before[prefix] === raw[prefix]) prefix += 1;
  let suffix = 0;
  while (
    suffix < shorter - prefix &&
    before[before.length - 1 - suffix] === raw[raw.length - 1 - suffix]
  ) {
    suffix += 1;
  }
  let keptAfter = countKept(raw.slice(raw.length - suffix));
  let caret = formatted.length;
  while (caret > 0 && keptAfter > 0) {
    caret -= 1;
    if (isKept(formatted[caret])) keptAfter -= 1;
  }
  return caret;
}

/**
 * Lets the native field own its text while the screen still passes `value`.
 *
 * A controlled `value` drops keystrokes: each one re-renders the screen (a whole sheet), and
 * when typing outpaces that, React writes the older `value` back over letters typed in
 * between (tested on a device: fast taps kept "11" of "15551"). Instead the field mounts with
 * the first `value` as its default text and is only written to when it must: when `format`
 * changes the text, and when `value` changes from outside (a sheet clearing its form, or
 * loading an entry to edit). `onChangeText` runs as a transition, so the re-render yields to
 * the next keystroke. A keystroke that beats an outside write to native is moved onto the
 * written text (see `replayOnto`), so a clear can't be lost to fast typing.
 *
 * Returns the props for React Native's TextInput in place of `value`/`onChangeText`/`onChange`.
 */
function useNativeOwnedText(
  {
    value,
    format,
    onChangeText,
    onChange,
    onShownText,
  }: Pick<
    TextInputProps,
    "value" | "format" | "onChangeText" | "onChange" | "onShownText"
  >,
  inputRef: { current: TextInputRef | null },
): Pick<TextInputProps, "defaultValue" | "onChangeText" | "onChange"> | null {
  const owned = value !== undefined;
  /**
   * The text the field mounts with. It follows `value` only until the first keystroke: React
   * Native passes `defaultValue` to native as the text, so changing it is a controlled write
   * in disguise (see the outside write below for why it must, before then).
   */
  const [mountText, setMountText] = useState(value);
  /** What the native field shows right now. */
  const nativeText = useRef(value ?? "");
  /**
   * Texts reported through `onChangeText` that `value` hasn't caught up with yet. While
   * typing, `value` trails the field; seeing one of these is that lag, not a new value.
   */
  const reported = useRef<string[]>([]);
  /** The latest keystroke's event count from native. */
  const eventCount = useRef(0);
  /**
   * The last write of a `value` set from outside, until a keystroke shows whether native took
   * it (see `replayOnto`).
   */
  const outsideWrite = useRef<OutsideWrite | null>(null);
  const onShownTextRef = useRef(onShownText);
  useLayoutEffect(() => {
    onShownTextRef.current = onShownText;
  });

  /**
   * Shows `text` in the native field, as of the keystroke numbered `atEvent`, with the caret at
   * `caret` (or where it is). Native applies a text write only with that count, and ignores it
   * if more was typed since (the next keystroke formats again), so a write can't drop letters.
   */
  const writeNative = useCallback(
    (text: string, atEvent = eventCount.current, caret?: number) => {
      nativeText.current = text;
      setNativeText(inputRef.current, text, atEvent, caret);
    },
    [inputRef],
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
    if (value !== nativeText.current) {
      outsideWrite.current = {
        from: nativeText.current,
        to: value,
        atEvent: eventCount.current,
      };
      writeNative(value);
      // Native keeps the text a field mounted with in the shadow tree's state, which a write
      // doesn't touch. Before the first keystroke native's event count is still 0, so the
      // next state update (any re-layout) puts that text back over the write: the amount
      // field, remounted with the amount after More (all categories), kept the old amount
      // when Save & add another cleared it. Moving the mount text updates that state too.
      // Once typing starts native's count is ahead of the state's, and the write holds.
      if (eventCount.current === 0) setMountText(value);
      onShownTextRef.current?.(value);
    }
  }, [value, writeNative]);

  if (!owned) return null;
  return {
    defaultValue: mountText,
    // React Native calls onChange (with the keystroke's count) just before onChangeText.
    onChange: (event: TextInputChangeEvent) => {
      eventCount.current = event.nativeEvent.eventCount;
      onChange?.(event);
    },
    onChangeText: (raw: string) => {
      const pending = outsideWrite.current;
      const replay = pending !== null && eventCount.current > pending.atEvent;
      const typed = replay ? replayOnto(raw, pending) : raw;
      const text = format ? format(typed) : typed;
      if (replay) {
        // Native may turn down the corrected text too, if more was typed since: keep
        // replaying until a keystroke lands on top of what was written.
        outsideWrite.current =
          typed === raw
            ? null
            : { from: raw, to: text, atEvent: eventCount.current };
      }
      if (text === raw) nativeText.current = raw;
      else {
        // Keep the caret by the edit as commas come and go (a replayed text has none).
        const caret =
          typed === raw
            ? caretAfterFormat(nativeText.current, raw, text)
            : undefined;
        writeNative(text, eventCount.current, caret);
      }
      onShownText?.(text);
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
  onShownText,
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
    { value, format, onChangeText, onChange, onShownText },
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
 * A filled single-line field with a leading icon and a calm 1.5 px ink outline (NB note field:
 * 48, r16, raised; search field: `size="lg"`, 56, r14, field colour).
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
        "flex-row items-center border-[1.5px] border-ink",
        lg
          ? "h-14 gap-3 rounded-icon-button bg-field px-4"
          : "h-12 gap-2.5 rounded-button bg-raised px-4",
        className,
      )}
    >
      <DynamicIcon
        {...(icon as DynamicIconProps)}
        size={lg ? 20 : 18}
        className="text-muted-foreground"
      />
      <TextInput
        className={cn(
          "h-full flex-1 text-base font-medium",
          inputClassName,
        )}
        {...props}
      />
      {trailing}
    </View>
  );
}
