import { View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import { cn } from "@/lib/utils";
import { ICONS } from "@/theme";

/** The 22 round mark at the end of a radio row in a sheet: a ring, or a filled check. */
export function RadioMark({ checked }: { checked: boolean }) {
  return (
    <View
      className={cn(
        "size-[22px] items-center justify-center rounded-full border-[1.5px]",
        checked ? "border-brand bg-brand" : "border-border-strong",
      )}
    >
      {checked ? (
        <DynamicIcon {...ICONS.check} size={14} className="text-background" />
      ) : null}
    </View>
  );
}
