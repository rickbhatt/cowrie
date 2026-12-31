import { View } from "react-native";

import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import { CATEGORY_COLORS, useThemeColors } from "@/theme";
import type { AvatarPerson, LedgerPerson } from "@/types";

const SIZES = {
  /** Members rows. */
  md: { box: "size-9", text: "text-sm" },
  /** A ledger's card before joining. */
  sm: { box: "size-7", text: "text-xs" },
  /** Beside a ledger in the sheets. */
  xs: { box: "size-[22px]", text: "text-[10px] leading-[13px]" },
} as const;

/** The others' hues, by their place in the ledger; the user is always yellow. */
const HUES = ["blue", "pink", "teal", "orange", "violet"] as const;

/** The people as avatars: a hue each, and none (yellow) for the user. */
export function avatarsOf(members: readonly LedgerPerson[]): AvatarPerson[] {
  let others = 0;
  return members.map(({ userId, name, isYou }) => ({
    key: userId,
    name,
    hue: isYou ? null : others++,
  }));
}

/** A person's initial in a round, ink-edged badge. Decorative: their name is beside it. */
export function MemberAvatar({
  person: { name, hue },
  size = "md",
  className,
}: {
  person: AvatarPerson;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const colors = useThemeColors();
  const { box, text } = SIZES[size];
  const tone =
    hue === null
      ? { solid: colors.primary, glyph: colors.onAccent }
      : CATEGORY_COLORS[HUES[hue % HUES.length]];
  return (
    <View
      className={cn(
        "items-center justify-center rounded-full border-[1.5px] border-ink",
        box,
        className,
      )}
      style={{ backgroundColor: tone.solid }}
    >
      <Text
        className={cn("font-extrabold", text)}
        style={{ color: tone.glyph }}
        allowFontScaling={false}
      >
        {[...name.trim()][0]?.toUpperCase() ?? "?"}
      </Text>
    </View>
  );
}

/** A few people as overlapping avatars. */
export function AvatarStack({
  people,
  size,
  max = 6,
}: {
  people: readonly AvatarPerson[];
  size: "sm" | "xs";
  max?: number;
}) {
  return (
    <View
      className="flex-row"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {people.slice(0, max).map((person, i) => (
        <MemberAvatar
          key={person.key}
          person={person}
          size={size}
          className={i > 0 ? "-ml-[7px]" : undefined}
        />
      ))}
    </View>
  );
}
