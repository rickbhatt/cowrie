import { View } from "react-native";

import { money } from "@/components/home/labels";
import { Text } from "@/components/ui/text";
import { formatPercent } from "@/domain/analytics";
import { PAYMENT_METHOD_LABELS } from "@/domain/entries";
import { paymentMethodColor, useColorScheme } from "@/theme";
import type { PaymentMethodShare } from "@/types";

import { InsightsSection } from "./section";

/** "Payment methods": a split bar, then a row per method with amounts and shares. */
export function PaymentSplit({
  payments,
}: {
  payments: readonly PaymentMethodShare[];
}) {
  const scheme = useColorScheme();

  return (
    <InsightsSection title="Payment methods" className="gap-3.5">
      <View
        className="h-3 flex-row gap-[3px]"
        importantForAccessibility="no-hide-descendants"
      >
        {payments.map((p) => (
          <View
            key={p.method}
            className="rounded-full"
            style={{
              flexGrow: p.share,
              flexBasis: 0,
              minWidth: 3,
              backgroundColor: paymentMethodColor(p.method, scheme),
            }}
          />
        ))}
      </View>
      <View>
        {payments.map((p) => {
          const label = PAYMENT_METHOD_LABELS[p.method];
          const amount = money(p.amountPaise);
          const pct = formatPercent(p.share);
          return (
            <View
              key={p.method}
              accessible
              accessibilityLabel={`${label}: ${amount}, ${pct}`}
              className="min-h-7 flex-row items-center gap-2.5 px-0.5 py-[9px]"
            >
              <View
                className="size-2.5 shrink-0 rounded-[4px]"
                style={{
                  backgroundColor: paymentMethodColor(p.method, scheme),
                }}
              />
              <Text
                className="min-w-0 flex-1 text-sm font-bold"
                numberOfLines={1}
              >
                {label}
              </Text>
              <Text className="text-sm font-semibold text-muted-foreground tabular-nums">
                {amount}
              </Text>
              <Text
                className="min-w-11 shrink-0 text-right text-sm font-extrabold tabular-nums"
                numberOfLines={1}
              >
                {pct}
              </Text>
            </View>
          );
        })}
      </View>
    </InsightsSection>
  );
}
