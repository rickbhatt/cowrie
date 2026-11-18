import { Redirect, Stack } from "expo-router";
import { ScrollView, View } from "react-native";

import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { formatAmountInput, formatINR } from "@/domain/money";
import { useThemeStore, type ThemePreference } from "@/stores/theme.store";
import {
  CATEGORY_COLOR_KEYS,
  TYPE_SCALE,
  useCategoryColor,
  useColorScheme,
  useThemeColors,
  type CategoryColor,
  type ColorToken,
  type TypeScaleVariant,
} from "@/theme";

// Dev-only screen (T02): every token in the active scheme, to check both modes on a device.

const PREFERENCES: ThemePreference[] = ["system", "light", "dark"];

const TYPE_SAMPLES: Record<TypeScaleVariant, string> = {
  hero: "40%",
  amountXl: formatINR(4600000),
  title: "Expenses",
  amount: formatINR(1840000),
  section: "Top categories",
  body: "Big Bazaar groceries",
  caption: "Today · UPI",
};

const RADII = [
  ["chip 12", "rounded-chip"],
  ["button 16", "rounded-button"],
  ["stat 18", "rounded-stat"],
  ["card 24", "rounded-card"],
  ["sheet 28", "rounded-sheet"],
] as const;

const MONEY_SAMPLES: [string, string][] = [
  ["formatINR(12500000)", formatINR(12500000)],
  ["formatINR(12500050)", formatINR(12500050)],
  ["formatINR(4000000, sign: always)", formatINR(4000000, { sign: "always" })],
  ["formatINR(-145000)", formatINR(-145000)],
  ['formatAmountInput("125000.5")', formatAmountInput("125000.5")],
];

export default function ThemeDemo() {
  const preference = useThemeStore((s) => s.preference);
  const setPreference = useThemeStore((s) => s.setPreference);
  const scheme = useColorScheme();
  const colors = useThemeColors();

  if (!__DEV__) return <Redirect href="/" />;

  return (
    <>
      <Stack.Screen options={{ title: "Theme" }} />
      <ScrollView
        className="flex-1 bg-background"
        contentContainerClassName="gap-6 px-screen pb-12 pt-4"
      >
        <Section title={`Scheme · ${scheme}`}>
          <View className="flex-row gap-2">
            {PREFERENCES.map((p) => (
              <Button
                key={p}
                size="sm"
                variant={p === preference ? "default" : "secondary"}
                className="flex-1"
                onPress={() => setPreference(p)}
              >
                {p}
              </Button>
            ))}
          </View>
        </Section>

        <Section title="Colour tokens">
          <View className="flex-row flex-wrap gap-3">
            {(Object.keys(colors) as ColorToken[]).map((token) => (
              <View key={token} className="w-[30%] gap-1">
                <View
                  className="h-10 rounded-tile border border-border"
                  style={{ backgroundColor: colors[token] }}
                />
                <Text className="text-xs font-bold">{token}</Text>
                <Text variant="caption">{colors[token]}</Text>
              </View>
            ))}
          </View>
        </Section>

        <Section title="Type scale">
          {(Object.keys(TYPE_SCALE) as TypeScaleVariant[]).map((variant) => (
            <View key={variant} className="gap-1 border-b border-border pb-3">
              <Text variant="caption">{variant}</Text>
              <Text variant={variant}>{TYPE_SAMPLES[variant]}</Text>
            </View>
          ))}
        </Section>

        <Section title="Category colours">
          {CATEGORY_COLOR_KEYS.map((key) => (
            <CategoryRow key={key} hue={key} />
          ))}
        </Section>

        <Section title="Radii">
          <View className="flex-row flex-wrap gap-3">
            {RADII.map(([label, className]) => (
              <View key={label} className="items-center gap-1">
                <View
                  className={`size-14 border border-brand bg-brand-soft ${className}`}
                />
                <Text variant="caption">{label}</Text>
              </View>
            ))}
          </View>
        </Section>

        <Section title="Semantic">
          <View className="flex-row flex-wrap gap-2">
            <Badge className="bg-success-soft" labelClassName="text-success">
              On track for ₹27,800
            </Badge>
            <Badge
              className="bg-warning-soft"
              labelClassName="text-warning-strong"
            >
              Heading to ₹31,200
            </Badge>
            <Badge
              className="bg-destructive-soft"
              labelClassName="text-destructive-strong"
            >
              Over by ₹1,450
            </Badge>
            <Badge className="bg-brand-soft" labelClassName="text-brand-strong">
              Tonal
            </Badge>
          </View>
          <View className="h-2.5 rounded-full bg-track">
            <View className="h-2.5 w-2/5 rounded-full bg-brand" />
          </View>
        </Section>

        <Section title="Money">
          {MONEY_SAMPLES.map(([call, result]) => (
            <View key={call} className="flex-row justify-between gap-3">
              <Text variant="caption" className="flex-1">
                {call}
              </Text>
              <Text variant="body" className="tabular-nums">
                {result}
              </Text>
            </View>
          ))}
        </Section>
      </ScrollView>
    </>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View className="gap-3 rounded-card border border-border bg-card p-5">
      <Text variant="section">{title}</Text>
      {children}
    </View>
  );
}

function CategoryRow({ hue }: { hue: CategoryColor }) {
  const { fg, soft } = useCategoryColor(hue);
  return (
    <View className="flex-row items-center gap-3">
      <View
        className="size-10 items-center justify-center rounded-tile"
        style={{ backgroundColor: soft }}
      >
        <View className="size-4 rounded-full" style={{ backgroundColor: fg }} />
      </View>
      <Text variant="body" className="flex-1">
        {hue}
      </Text>
      <Text variant="caption">
        {fg} / {soft}
      </Text>
    </View>
  );
}

function Badge({
  className,
  labelClassName,
  children,
}: {
  className: string;
  labelClassName: string;
  children: string;
}) {
  return (
    <View className={`rounded-full px-2.5 py-1 ${className}`}>
      <Text className={`text-xs font-extrabold ${labelClassName}`}>
        {children}
      </Text>
    </View>
  );
}
