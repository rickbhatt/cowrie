import { useState, type Ref } from "react";
import { View } from "react-native";

import { TextInput, type TextInputRef } from "@/components/ui/text-input";
import { Text } from "@/components/ui/text";
import {
  formatAmountInput,
  parseRupees,
  RUPEE,
  type Paise,
} from "@/domain/money";
import { cn } from "@/lib/utils";

const AMOUNT_TEXT = "text-[54px] font-extrabold tracking-[-2px] tabular-nums";

/**
 * The big amount field of the Add/Edit sheets: "₹" then the amount in 54 ExtraBold, centred,
 * on the system decimal-pad. Groups the Indian way as you type (1,25,000) and reports paise
 * (null while empty or invalid).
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
  // A TextInput doesn't size to its text, so measure the text and size the input to it;
  // that keeps "₹" hugging the number while the pair stays centred.
  const [textWidth, setTextWidth] = useState(0);
  const shown = value || placeholder;

  return (
    <View
      className={cn(
        "h-[60px] flex-row items-center justify-center gap-1",
        className,
      )}
    >
      {/* Off-screen copy of the text, measured against the full row width. */}
      <Text
        aria-hidden
        className={cn(AMOUNT_TEXT, "absolute top-0 left-0 opacity-0")}
        numberOfLines={1}
        onLayout={(e) => setTextWidth(e.nativeEvent.layout.width)}
      >
        {shown}
      </Text>
      <Text className="text-[30px] font-bold text-muted-foreground">
        {RUPEE}
      </Text>
      <TextInput
        ref={ref}
        value={value}
        onChangeText={(raw) => {
          const text = formatAmountInput(raw);
          onChangeValue(text, parseRupees(text));
        }}
        placeholder={placeholder}
        keyboardType="decimal-pad"
        returnKeyType="done"
        autoFocus={autoFocus}
        onSubmitEditing={onSubmitEditing}
        accessibilityLabel={accessibilityLabel}
        // Room for the caret, and never narrower than one digit.
        style={{ width: Math.max(textWidth + 8, 40) }}
        className={cn(AMOUNT_TEXT, "h-[60px]")}
      />
    </View>
  );
}
