import { View } from "react-native";

import { Card } from "@/components/ui/card";
import { CategoryTile } from "@/components/ui/icon-tile";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Text } from "@/components/ui/text";
import { formatPercent } from "@/domain/analytics";
import { useCategoryColor } from "@/theme";
import type { CategorySpending } from "@/types";

import { money } from "./labels";
import { HomeSection } from "./section-header";

function CategoryLine({
  share,
  widthRatio,
}: {
  share: CategorySpending;
  /** Bar length relative to the top category. */
  widthRatio: number;
}) {
  const { category } = share;
  const { solid } = useCategoryColor(category.color);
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
          <Text className="shrink text-sm font-bold" numberOfLines={1}>
            {category.name}
          </Text>
          <Text className="text-sm font-bold tabular-nums">
            {amount}{" "}
            <Text className="text-sm font-semibold text-muted-foreground">
              · {pct}
            </Text>
          </Text>
        </View>
        <ProgressBar value={widthRatio} size="sm" fillColor={solid} />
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
    <HomeSection
      title="Top categories"
      linkLabel="Insights"
      onLinkPress={onInsightsPress}
    >
      {/* Calm card: r16, p16, rows 14 apart. */}
      <Card variant="list" className="gap-3.5 p-4">
        {top.map((share) => (
          <CategoryLine
            key={share.categoryId}
            share={share}
            widthRatio={largest > 0 ? share.amountPaise / largest : 0}
          />
        ))}
      </Card>
    </HomeSection>
  );
}
