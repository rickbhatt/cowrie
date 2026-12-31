import { View } from "react-native";

import { StyledPressableScale } from "@/components/ui/button";
import { LedgerTile } from "@/components/ui/icon-tile";
import { RadioMark } from "@/components/ui/radio-mark";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import type { Ledger, LedgerPerson } from "@/types";

import { AvatarStack, avatarsOf } from "./member-avatar";

/** A ledger to pick in a sheet (the switcher, Add to): tile, name over a caption, radio mark. */
export function LedgerChoice({
  ledger,
  members,
  caption,
  checked,
  onPress,
}: {
  ledger: Pick<Ledger, "name" | "icon" | "color">;
  /** Up to three show as avatars in a shared ledger. */
  members: readonly LedgerPerson[];
  caption: string;
  checked: boolean;
  onPress: () => void;
}) {
  return (
    <StyledPressableScale
      accessibilityRole="radio"
      accessibilityState={{ checked }}
      accessibilityLabel={`${ledger.name}. ${caption}`}
      onPress={onPress}
      className={cn(
        // Every row keeps the outline (transparent when not selected) so nothing shifts.
        "min-h-[60px] flex-row items-center gap-3 rounded-[14px] border-[1.5px] px-3 py-2.5",
        checked ? "border-ink bg-brand-soft" : "border-transparent",
      )}
    >
      <LedgerTile color={ledger.color} icon={ledger.icon} />
      <View className="min-w-0 flex-1 gap-[3px]">
        <Text className="text-[15px] font-extrabold" numberOfLines={1}>
          {ledger.name}
        </Text>
        <Text
          className={cn(
            "text-xs text-muted-foreground tabular-nums",
            checked ? "font-bold" : "font-semibold",
          )}
          numberOfLines={1}
        >
          {caption}
        </Text>
      </View>
      {members.length > 1 ? (
        <AvatarStack people={avatarsOf(members)} size="xs" max={3} />
      ) : null}
      <RadioMark checked={checked} />
    </StyledPressableScale>
  );
}
