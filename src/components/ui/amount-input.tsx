import { useEffect, useState, type Ref } from "react";
import { View } from "react-native";
import Animated from "react-native-reanimated";

import { TextInput, type TextInputRef } from "@/components/ui/text-input";
import { Text } from "@/components/ui/text";
import {
  formatAmountInput,
  parseRupees,
  RUPEE,
  type Paise,
} from "@/domain/money";
import { GLIDE_MS, glideX } from "@/lib/motion";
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
 * Typing fast keeps every digit: the native field owns its text and only takes `value` when
 * it changes from outside (see `TextInput`). Then the field measures itself again a couple of
 * frames later, and the pair glides to its new centre (e.g. back from the left after Save &
 * add another clears a long amount) instead of jumping there. Typing moves it at once.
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
  /** On for the re-measure after an outside write, until its glide has run. */
  const [gliding, setGliding] = useState(false);
  useEffect(() => {
    if (!gliding) return;
    const timer = setTimeout(() => setGliding(false), GLIDE_MS + 50);
    return () => clearTimeout(timer);
  }, [gliding]);
  const layout = gliding ? glideX : undefined;

  return (
    <View
      className={cn(
        "h-[60px] flex-row items-center justify-center gap-2",
        className,
      )}
    >
      <Animated.View layout={layout}>
        <Text className="text-[30px] font-bold text-muted-foreground">
          {RUPEE}
        </Text>
      </Animated.View>
      <Animated.View layout={layout} className="shrink">
        <TextInput
          ref={ref}
          value={value}
          format={formatAmountInput}
          onChangeText={(text) => onChangeValue(text, parseRupees(text))}
          placeholder={placeholder}
          keyboardType="decimal-pad"
          returnKeyType="done"
          autoFocus={autoFocus}
          onSubmitEditing={onSubmitEditing}
          onRemeasure={() => setGliding(true)}
          accessibilityLabel={accessibilityLabel}
          // The measured width ends at the last glyph (less the −2 tracking): leave room for
          // the caret so it isn't clipped. `shrink` keeps a huge amount inside the row.
          className="h-[60px] shrink pr-1 text-[54px] font-extrabold tracking-[-2px] tabular-nums"
        />
      </Animated.View>
    </View>
  );
}
