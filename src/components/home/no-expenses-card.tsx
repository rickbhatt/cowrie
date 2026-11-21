import { View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { ICONS } from "@/theme";

/** A tilted card behind a list card with a "+" badge (HomeEmpty). */
function Illustration() {
  return (
    <View className="h-[104px] w-[132px]" aria-hidden>
      <View
        className="absolute top-5 left-1.5 h-[76px] w-[120px] rounded-[18px] bg-brand-soft"
        style={{ transform: [{ rotate: "-8deg" }] }}
      />
      <View className="absolute top-3.5 left-1.5 h-[76px] w-[120px] justify-center gap-2 rounded-[18px] border-[1.5px] border-brand-line bg-card px-4">
        <View className="h-2 w-[60%] rounded-full bg-border" />
        <View className="h-2 w-[85%] rounded-full bg-track" />
        <View className="h-2 w-[40%] rounded-full bg-track" />
      </View>
      <View className="absolute -right-1 bottom-0 size-10 items-center justify-center rounded-icon-button bg-primary">
        <DynamicIcon
          {...ICONS.add}
          size={22}
          className="text-primary-foreground"
        />
      </View>
    </View>
  );
}

/** The cycle has no expenses yet: an illustration and an Add expense button. */
export function NoExpensesCard({ onAddExpense }: { onAddExpense: () => void }) {
  return (
    <View className="mt-3 items-center gap-3.5 rounded-sheet border border-border bg-card px-7 pt-9 pb-7">
      <Illustration />
      <Text
        role="heading"
        className="mt-1.5 text-center text-[22px] font-extrabold tracking-[-0.4px]"
      >
        No expenses yet
      </Text>
      <Text className="text-center text-[15px] leading-[22px] text-muted-foreground">
        Log your first spend. Amount, category, save: three taps.
      </Text>
      <Button size="action" className="mt-2 w-full" onPress={onAddExpense}>
        <DynamicIcon {...ICONS.add} size={20} />
        <Text className="font-bold">Add expense</Text>
      </Button>
    </View>
  );
}
