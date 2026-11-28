import { View } from "react-native";

import { StyledPressableOpacity } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CategoryTile } from "@/components/ui/icon-tile";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Text } from "@/components/ui/text";
import { formatPercent } from "@/domain/analytics";
import { cn } from "@/lib/utils";
import { useCategoryColor } from "@/theme";
import type { CategorySpending } from "@/types";

import { money } from "./labels";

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
      <Text variant="section">{title}</Text>
      <StyledPressableOpacity
        accessibilityRole="link"
        onPress={onLinkPress}
        hitSlop={8}
        className="min-h-8 justify-center"
      >
        <Text className="text-[13px] font-bold text-brand-text">
          {linkLabel}
        </Text>
      </StyledPressableOpacity>
    </View>
  );
}

function CategoryLine({
  share,
  widthRatio,
}: {
  share: CategorySpending;
  /** Bar length relative to the top category. */
  widthRatio: number;
}) {
  const { category } = share;
  const { fg } = useCategoryColor(category.color);
  const amount = money(share.amountPaise);
  const pct = formatPercent(share.shareOfSpending);
  return (
    <View
      accessible
      accessibilityLabel={`${category.name}: ${amount}, ${pct} of spending`}
      className="flex-row items-center gap-3"
    >
      <CategoryTile color={category.color} icon={category.icon} size="sm" />
      <View className="min-w-0 flex-1 gap-1.5">
        <View className="flex-row justify-between gap-2">
          <Text className="shrink text-[13px] font-bold" numberOfLines={1}>
            {category.name}
          </Text>
          <Text className="text-[13px] font-bold tabular-nums">
            {amount}{" "}
            <Text className="text-[13px] font-semibold text-muted-foreground">
              · {pct}
            </Text>
          </Text>
        </View>
        <ProgressBar value={widthRatio} size="sm" fillColor={fg} />
      </View>
    </View>
  );
}

/** The three biggest categories this cycle, bars relative to the biggest. */
export function TopCategories({
  categories,
  onInsightsPress,
}: {
  categories: readonly CategorySpending[];
  onInsightsPress: () => void;
}) {
  const top = categories.slice(0, 3);
  const largest = top[0]?.amountPaise ?? 0;
  return (
    <Card className="gap-3.5 px-5 py-[18px]">
      <SectionHeader
        title="Top categories"
        linkLabel="Insights"
        onLinkPress={onInsightsPress}
      />
      {top.map((share) => (
        <CategoryLine
          key={share.categoryId}
          share={share}
          widthRatio={largest > 0 ? share.amountPaise / largest : 0}
        />
      ))}
    </Card>
  );
}
