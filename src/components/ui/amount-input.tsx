import { useState, type Ref } from "react";
import { View } from "react-native";

import { TextInput } from "@/components/ui/text-input";
import { Text } from "@/components/ui/text";
import { formatAmountInput, parseRupees, RUPEE } from "@/domain/money";
import { cn } from "@/lib/utils";
import type { Paise, TextInputRef } from "@/types";

/** The amount's type: shared by the field and the hidden copy that sizes it. */
const AMOUNT_TEXT = "text-[54px] font-extrabold tracking-[-2px] tabular-nums";

/**
 * The big amount field of the Add/Edit sheets: "₹" then the amount in 54 ExtraBold, centred,
 * on the system decimal-pad. Groups the Indian way as you type (1,25,000) and reports paise
 * (null while empty or invalid).
 *
 * The field is as wide as its digits, so the "₹" + amount pair stays centred. That width comes
 * from a hidden `Text` holding a copy of what the field shows (or the placeholder), with the
 * field laid over it. The field can't size itself: on Android a text input is measured from a
 * copy of its text that lags behind (React Native measures it before syncing that copy, and
 * text written from JS, like the grouping commas or a cleared form, never reaches it), so its
 * width went stale: digits pushed off to the left, an empty field that stayed wide. A `Text` is
 * measured from its own children, always the current text.
 *
 * Typing fast keeps every digit: the native field owns its text and only takes `value` when
 * it changes from outside (see `TextInput`). The copy follows the field straight away, through
 * `onShownText`.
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
  /** What the field shows right now. */
  const [shown, setShown] = useState(value);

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
      {/* `shrink` keeps a huge amount inside the row (the field then scrolls). */}
      <View className="h-[60px] shrink justify-center">
        <Text
          testID="amount-sizer"
          numberOfLines={1}
          aria-hidden
          importantForAccessibility="no-hide-descendants"
          // The measured width ends at the last glyph (less the −2 tracking): leave room for
          // the caret so it isn't clipped.
          className={cn("pr-1 opacity-0", AMOUNT_TEXT)}
        >
          {shown || placeholder}
        </Text>
        <TextInput
          ref={ref}
          value={value}
          format={formatAmountInput}
          onShownText={setShown}
          onChangeText={(text) => onChangeValue(text, parseRupees(text))}
          placeholder={placeholder}
          keyboardType="decimal-pad"
          returnKeyType="done"
          autoFocus={autoFocus}
          onSubmitEditing={onSubmitEditing}
          accessibilityLabel={accessibilityLabel}
          className={cn("absolute inset-0 h-[60px] pr-1", AMOUNT_TEXT)}
        />
      </View>
    </View>
  );
}
