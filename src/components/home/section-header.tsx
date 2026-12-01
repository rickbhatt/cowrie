import type { ReactNode } from "react";
import { View } from "react-native";

import { StyledPressableOpacity } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";

/** A section heading with a link on the right ("Top categories · Insights"). */
export function SectionHeader({
  title,
  linkLabel,
  onLinkPress,
  className,
}: {
  title: string;
  linkLabel: string;
  onLinkPress: () => void;
  className?: string;
}) {
  return (
    <View className={cn("flex-row items-center justify-between", className)}>
      <Text variant="section" className="text-[18px]">
        {title}
      </Text>
      <StyledPressableOpacity
        accessibilityRole="link"
        onPress={onLinkPress}
        hitSlop={8}
        className="min-h-8 justify-center"
      >
        <Text className="text-sm font-extrabold text-brand-text">
          {linkLabel}
        </Text>
      </StyledPressableOpacity>
    </View>
  );
}

/**
 * A Home section: the header row outside the card (0 4 4 padding), then the card 4 below it,
 * 8 below the previous section. Top categories and Recent share it so their headers match.
 */
export function HomeSection({
  title,
  linkLabel,
  onLinkPress,
  children,
}: {
  title: string;
  linkLabel: string;
  onLinkPress: () => void;
  children: ReactNode;
}) {
  return (
    <View className="mt-2 gap-1">
      <SectionHeader
        title={title}
        linkLabel={linkLabel}
        onLinkPress={onLinkPress}
        className="px-1 pb-1"
      />
      {children}
    </View>
  );
}
