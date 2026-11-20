import type { ReactNode } from "react";
import { View } from "react-native";

import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";

import type { Tone } from "./labels";

/** Text colour for each tone of a figure or delta. */
export const TONE_TEXT: Record<Tone, string> = {
  default: "text-foreground",
  success: "text-success",
  warning: "text-warning",
  destructive: "text-destructive",
  muted: "text-muted-foreground",
};

/** An Insights card: r24, 18 padding, a 16 heading with an optional caption and trailing. */
export function InsightsSection({
  title,
  caption,
  trailing,
  children,
  className,
}: {
  title?: string;
  caption?: string | null;
  trailing?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("gap-4 p-[18px]", className)}>
      {title ? (
        <View className="flex-row items-end justify-between gap-3">
          <View className="min-w-0 shrink gap-1.5">
            <Text variant="section">{title}</Text>
            {caption ? (
              <Text className="text-xs font-semibold text-muted-foreground">
                {caption}
              </Text>
            ) : null}
          </View>
          {trailing}
        </View>
      ) : null}
      {children}
    </Card>
  );
}
