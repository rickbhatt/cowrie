import {
  startTransition,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type Ref,
} from "react";
import { View } from "react-native";

import { TextInput, type TextInputRef } from "@/components/ui/text-input";
import { Text } from "@/components/ui/text";
import {
  formatAmountInput,
  parseRupees,
  RUPEE,
  type Paise,
} from "@/domain/money";
import { setNativeText } from "@/lib/native-text";
import { cn } from "@/lib/utils";

/**
 * The big amount field of the Add/Edit sheets: "₹" then the amount in 54 ExtraBold, centred,
 * on the system decimal-pad. Groups the Indian way as you type (1,25,000) and reports paise
 * (null while empty or invalid).
 *
 * The input has no fixed width: the New Architecture measures a TextInput by its text (or
 * its placeholder when empty) during native layout, so it hugs the digits and the "₹" + amount
 * pair stays centred in the same frame as each keystroke.
 *
 * The native field owns its text (it isn't controlled by `value`). Each keystroke re-renders
 * the sheet, and when typing outpaced that, writing `value` back from JS replaced digits typed
 * in between (tested on a device: fast taps kept "11" of "15551"). Instead the field writes to
 * the native text only when it must: to add the commas, and when `value` changes from outside
 * (the sheet clears it after "Save & add another" or loads an expense to edit).
 */
export function AmountInput({
  value,
  onChangeValue,
  autoFocus = true,
  placeholder = "0",
  accessibilityLabel = "Amount",
  onSubmitEditing,
  className,
  ref,
}: {
  /** The field text, already formatted (keep it in state; start from `formatAmountInput`). */
  value: string;
  onChangeValue: (text: string, paise: Paise | null) => void;
  autoFocus?: boolean;
  placeholder?: string;
  accessibilityLabel?: string;
  onSubmitEditing?: () => void;
  className?: string;
  ref?: Ref<TextInputRef>;
}) {
  const inputRef = useRef<TextInputRef | null>(null);
  /**
   * The text the field mounts with. It must not follow `value`: React Native passes
   * `defaultValue` to native as the text, so a changing one is a controlled write in disguise.
   */
  const [initialText] = useState(value);
  /** What the native field shows right now. */
  const nativeText = useRef(value);
  /**
   * Texts reported through `onChangeValue` that `value` hasn't caught up with yet. While
   * typing, `value` trails the field; seeing one of these is that lag, not a new value.
   */
  const reported = useRef<string[]>([]);

  const setRefs = useCallback(
    (instance: TextInputRef | null) => {
      inputRef.current = instance;
      if (typeof ref === "function") ref(instance);
      else if (ref) ref.current = instance;
    },
    [ref],
  );

  /** The latest keystroke's event count from native. */
  const eventCount = useRef(0);

  /**
   * Shows `text` in the native field, as of the keystroke numbered `atEvent`. Native applies a
   * text write only with that count, and ignores it if more was typed since (the next
   * keystroke formats again), so a write can't drop digits.
   */
  const writeNative = (text: string, atEvent = eventCount.current) => {
    nativeText.current = text;
    setNativeText(inputRef.current, text, atEvent);
  };

  // A value set from outside (cleared, or an expense loaded): show it. One the field reported
  // itself is only the sheet catching up with typing, so leave the field alone.
  useLayoutEffect(() => {
    const echo = reported.current.lastIndexOf(value);
    if (echo !== -1) {
      reported.current = reported.current.slice(echo + 1);
      return;
    }
    reported.current = [];
    if (value !== nativeText.current) writeNative(value);
  }, [value]);

  return (
    <View
      className={cn(
        "h-[60px] flex-row items-center justify-center gap-2",
        className,
      )}
    >
      <Text className="text-[30px] font-bold text-muted-foreground">
        {RUPEE}
      </Text>
      <TextInput
        ref={setRefs}
        defaultValue={initialText}
        // React Native calls onChange (with the keystroke's count) just before onChangeText.
        onChange={(event) => {
          eventCount.current = event.nativeEvent.eventCount;
        }}
        onChangeText={(raw) => {
          const text = formatAmountInput(raw);
          if (text === raw) nativeText.current = raw;
          else writeNative(text); // commas, or a stray character dropped
          reported.current.push(text);
          // The sheet's re-render can wait: as a transition it yields to the next keystroke.
          startTransition(() => onChangeValue(text, parseRupees(text)));
        }}
        placeholder={placeholder}
        keyboardType="decimal-pad"
        returnKeyType="done"
        autoFocus={autoFocus}
        onSubmitEditing={onSubmitEditing}
        accessibilityLabel={accessibilityLabel}
        // The measured width ends at the last glyph (less the −2 tracking): leave room for
        // the caret so it isn't clipped. `shrink` keeps a huge amount inside the row.
        className="h-[60px] shrink pr-1 text-[54px] font-extrabold tracking-[-2px] tabular-nums"
      />
    </View>
  );
}
