import {
  BottomSheetTextInput,
  useBottomSheetInternal,
} from "@gorhom/bottom-sheet";
import { styled } from "nativewind";
import type { ComponentProps, ComponentRef, ReactNode, Ref } from "react";
import { TextInput as RNTextInput, View } from "react-native";

import { DynamicIcon, type DynamicIconProps } from "@/components/dynamic-icon";
import { cn } from "@/lib/utils";
import { ICONS, useThemeColors } from "@/theme";

const StyledSheetTextInput = styled(BottomSheetTextInput);

export type TextInputRef = ComponentRef<typeof RNTextInput>;

export type TextInputProps = Omit<ComponentProps<typeof RNTextInput>, "ref"> & {
  className?: string;
  ref?: Ref<TextInputRef>;
};

/**
 * A TextInput that uses the bottom sheet's input inside a sheet (so the sheet rides on the
 * keyboard) and React Native's elsewhere. Manrope, foreground text, brand caret.
 */
export function TextInput({ className, ref, ...props }: TextInputProps) {
  const inSheet = useBottomSheetInternal(true) !== null;
  const colors = useThemeColors();
  const Input = inSheet ? StyledSheetTextInput : RNTextInput;
  return (
    <Input
      // The sheet's input forwards to a gesture-handler TextInput with the same instance API.
      ref={ref as never}
      placeholderTextColor={colors.mutedForeground}
      selectionColor={colors.brand}
      cursorColor={colors.brand}
      className={cn("p-0 font-sans text-foreground", className)}
      {...props}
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
