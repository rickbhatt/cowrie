import type { ReactNode } from "react";
import { View } from "react-native";

import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import type { Tone } from "@/types";

/** Text colour for each tone of a figure or delta. */
export const TONE_TEXT: Record<Tone, string> = {
  default: "text-foreground",
  success: "text-success",
  warning: "text-warning",
  destructive: "text-destructive",
  bad: "text-delta-bad",
  muted: "text-muted-foreground",
};

/**
 * An Insights card: r18, 20 padding, a 20 heading over an optional 14 caption (2 apart), and
 * an optional trailing item lined up with the heading's bottom (or top, with `alignTrailing`).
 */
export function InsightsSection({
  title,
  caption,
  trailing,
  alignTrailing = "end",
  children,
  className,
}: {
  title?: string;
  caption?: string | null;
  trailing?: ReactNode;
  alignTrailing?: "start" | "end";
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("gap-4 p-5", className)}>
      {title ? (
        <View
          className={cn(
            "flex-row justify-between gap-2",
            alignTrailing === "start" ? "items-start" : "items-end",
          )}
        >
          <View className="min-w-0 flex-1 gap-0.5">
            <Text className="text-xl font-extrabold">{title}</Text>
            {caption ? (
              <Text className="text-sm font-medium text-muted-foreground">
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
