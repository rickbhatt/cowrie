import { Redirect, Stack } from "expo-router";
import { useState, type ReactNode } from "react";
import { ScrollView, View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import { AmountInput } from "@/components/ui/amount-input";
import { Sheet, SheetActions, useSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Card, StatCard } from "@/components/ui/card";
import {
  Badge,
  CategoryChip,
  ChipRow,
  FilterChip,
  SelectChip,
} from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { CategoryTile, IconTile } from "@/components/ui/icon-tile";
import {
  ListDivider,
  ListRow,
  ListSectionLabel,
} from "@/components/ui/list-row";
import { ProgressBar } from "@/components/ui/progress-bar";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Snackbar } from "@/components/ui/snackbar";
import { Switch } from "@/components/ui/switch";
import { Text } from "@/components/ui/text";
import { TextField } from "@/components/ui/text-input";
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  type PaymentMethod,
} from "@/domain/entries";
import { formatINR } from "@/domain/money";
import { showSnackbar } from "@/stores/snackbar.store";
import { useThemeStore, type ThemePreference } from "@/stores/theme.store";
import { ICONS, useCategoryColor } from "@/theme";

// Dev-only screen (T07): every UI kit component, to check both schemes on a device.

const THEMES = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
] as const satisfies { value: ThemePreference; label: string }[];

const DEMO_CATEGORIES = [
  { id: "food", label: "Food", color: "orange", icon: "cutlery" },
  { id: "trans", label: "Transport", color: "blue", icon: "car" },
  { id: "groc", label: "Groceries", color: "teal", icon: "basket" },
  { id: "bills", label: "Bills", color: "amber", icon: "bolt" },
  { id: "subs", label: "Subscriptions", color: "indigo", icon: "repeat" },
  { id: "shop", label: "Shopping", color: "pink", icon: "bag" },
  { id: "ent", label: "Entertainment", color: "purple", icon: "play" },
  { id: "rent", label: "Rent", color: "violet", icon: "home" },
  { id: "health", label: "Health", color: "cyan", icon: "heart" },
] as const;

export default function UiKitDemo() {
  const preference = useThemeStore((s) => s.preference);
  const setPreference = useThemeStore((s) => s.setPreference);
  const [basis, setBasis] = useState<"amount" | "percent">("amount");
  const [toggle, setToggle] = useState(true);
  const [payment, setPayment] = useState<PaymentMethod>("upi");
  const [category, setCategory] = useState("food");
  const [upiFilter, setUpiFilter] = useState(true);
  const rent = useCategoryColor("violet");

  if (!__DEV__) return <Redirect href="/" />;

  return (
    <>
      <Stack.Screen options={{ title: "UI kit" }} />
      <ScrollView
        className="flex-1 bg-background"
        contentContainerClassName="gap-6 px-screen pb-16 pt-4"
        keyboardShouldPersistTaps="handled"
      >
        <SegmentedControl
          size="lg"
          accessibilityLabel="Theme"
          options={THEMES}
          value={preference}
          onChange={setPreference}
        />

        <Section title="Bottom sheet + amount input">
          <AddExpenseDemo />
        </Section>

        <Section title="Buttons">
          <Button size="xl">Primary · Save</Button>
          <Button size="action" variant="tonal">
            Tonal · Save & add another
          </Button>
          <View className="flex-row gap-2.5">
            <Button size="action" variant="neutral" className="flex-1">
              Neutral · Cancel
            </Button>
            <Button size="action" variant="destructiveSoft" className="flex-1">
              Destructive
            </Button>
          </View>
        </Section>

        <Section title="Cards">
          <View className="flex-row gap-2">
            <StatCard
              label="Income"
              value={formatINR(4600000)}
              onPress={() => {}}
            />
            <StatCard label="Spent" value={formatINR(1840000)} />
            <StatCard
              label="Left"
              value={formatINR(2760000)}
              valueClassName="text-success"
            />
          </View>
          <Card>
            <Text className="text-[13px] font-bold text-muted-foreground">
              Spent of income
            </Text>
            <Text variant="hero">40%</Text>
            <ProgressBar
              value={0.4}
              marker={0.71}
              accessibilityLabel="Spent of income"
            />
            <View className="flex-row justify-between">
              <Text variant="caption">₹18,400 of ₹46,000</Text>
              <Text variant="caption">71% of cycle gone</Text>
            </View>
          </Card>
        </Section>

        <Section title="Budget states">
          <BudgetRow
            dot="bg-success"
            spent="₹18,400"
            tone="success"
            label="On track for ₹27,800"
          />
          <BudgetRow
            dot="bg-warning"
            spent="₹24,100"
            tone="warning"
            label="Heading to ₹31,200"
          />
          <BudgetRow
            dot="bg-destructive"
            spent="₹31,450"
            tone="destructive"
            label="Over by ₹1,450"
          />
          <BudgetRow
            dot="bg-faint"
            spent="₹650"
            tone="neutral"
            label="Not enough data yet"
          />
        </Section>

        <Section title="List rows">
          <Card variant="list">
            <ListRow
              leading={<CategoryTile color="orange" icon="cutlery" />}
              title="Swiggy order"
              subtitle="Food & Dining · UPI"
              amount="₹420"
              onPress={() => {}}
            />
            <ListRow
              leading={
                <IconTile
                  glyph={ICONS.income}
                  className="bg-success-soft"
                  iconClassName="text-success"
                />
              }
              title="Income · Nov"
              subtitle="25 Oct"
              amount={formatINR(4000000, { sign: "always" })}
              amountClassName="text-success"
            />
          </Card>
          <ListSectionLabel>Cycle</ListSectionLabel>
          <Card variant="list" className="overflow-hidden py-0">
            <ListRow
              title="Cycle start day"
              value="25th of the month"
              chevron
              onPress={() => {}}
            />
            <ListDivider />
            <ListRow
              title="Default budget"
              value="₹30,000"
              chevron
              onPress={() => {}}
            />
            <ListDivider />
            <ListRow
              title="Dark mode"
              trailing={<Switch checked={toggle} onCheckedChange={setToggle} />}
            />
          </Card>
        </Section>

        <Section title="Chips">
          <View className="flex-row flex-wrap gap-2">
            <FilterChip label="Category" />
            <FilterChip
              label="UPI"
              active={upiFilter}
              onPress={() => setUpiFilter((v) => !v)}
            />
            <FilterChip label="Amount" />
          </View>
          <View accessibilityRole="radiogroup" className="flex-row gap-1.5">
            {PAYMENT_METHODS.map((m) => (
              <SelectChip
                key={m}
                label={PAYMENT_METHOD_LABELS[m]}
                selected={payment === m}
                onPress={() => setPayment(m)}
              />
            ))}
          </View>
          <ChipRow accessibilityLabel="Category">
            {DEMO_CATEGORIES.map((c) => (
              <CategoryChip
                key={c.id}
                label={c.label}
                color={c.color}
                icon={c.icon}
                selected={category === c.id}
                onPress={() => setCategory(c.id)}
              />
            ))}
          </ChipRow>
        </Section>

        <Section title="Segmented control · toggle">
          <SegmentedControl
            accessibilityLabel="Donut basis"
            options={[
              { value: "amount", label: "Amount" },
              { value: "percent", label: "% of income" },
            ]}
            value={basis}
            onChange={setBasis}
          />
          <View className="flex-row items-center justify-between">
            <Text variant="body">Toggle</Text>
            <Switch checked={toggle} onCheckedChange={setToggle} />
          </View>
        </Section>

        <Section title="Progress">
          <ProgressBar value={0.43} size="sm" fillColor={rent.fg} />
          <ProgressBar value={1.2} fillClassName="bg-destructive" />
          <ProgressBar value={Number.NaN} />
        </Section>

        <Section title="Text field">
          <TextField
            size="lg"
            icon={ICONS.search}
            placeholder="Search notes, categories"
          />
          <TextField placeholder="Add a note (optional)" />
        </Section>

        <Section title="Snackbar">
          <Snackbar
            snackbar={{
              message: "Zomato dinner · ₹565 deleted",
              icon: "delete",
              actionLabel: "Undo",
            }}
            onAction={() => {}}
          />
          <Button
            variant="neutral"
            size="action"
            onPress={() =>
              showSnackbar({
                message: "Expense deleted",
                icon: "delete",
                actionLabel: "Undo",
                onAction: () => showSnackbar({ message: "Restored" }),
              })
            }
          >
            Show snackbar
          </Button>
        </Section>

        <Section title="Empty state">
          <View className="h-96">
            <EmptyState
              title="Nothing spent this cycle"
              description="Expenses you add between 25 Oct and 24 Nov will show up here, grouped by day."
              actionLabel="Add expense"
              onAction={() => {}}
            />
          </View>
        </Section>
      </ScrollView>
    </>
  );
}

function AddExpenseDemo() {
  const [addRef, add] = useSheet();
  const [editRef, edit] = useSheet();
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("food");
  const [payment, setPayment] = useState<PaymentMethod>("upi");

  const body = (
    <>
      <AmountInput value={amount} onChangeValue={(text) => setAmount(text)} />
      <ChipRow accessibilityLabel="Category">
        {DEMO_CATEGORIES.map((c) => (
          <CategoryChip
            key={c.id}
            label={c.label}
            color={c.color}
            icon={c.icon}
            selected={category === c.id}
            onPress={() => setCategory(c.id)}
          />
        ))}
      </ChipRow>
      <View className="flex-row items-center gap-1.5">
        <View className="h-9 flex-row items-center gap-1.5 rounded-chip border border-border px-2.5">
          <DynamicIcon {...ICONS.calendar} size={15} />
          <Text className="text-[13px] font-bold">Today</Text>
        </View>
        <View className="mx-0.5 h-[22px] w-px bg-border" />
        {PAYMENT_METHODS.map((m) => (
          <SelectChip
            key={m}
            label={PAYMENT_METHOD_LABELS[m]}
            selected={payment === m}
            onPress={() => setPayment(m)}
          />
        ))}
      </View>
      <TextField placeholder="Add a note (optional)" returnKeyType="done" />
    </>
  );

  return (
    <View className="gap-2.5">
      <Button size="action" onPress={add.open}>
        Open Add expense
      </Button>
      <Button size="action" variant="neutral" onPress={edit.open}>
        Open Edit expense
      </Button>
      <Sheet
        ref={addRef}
        title="Add expense"
        actions={
          <SheetActions>
            <Button
              size="action"
              variant="tonal"
              className="flex-1"
              onPress={() => setAmount("")}
            >
              Save & add another
            </Button>
            <Button size="action" className="flex-1" onPress={add.close}>
              Save
            </Button>
          </SheetActions>
        }
      >
        {body}
      </Sheet>
      <Sheet
        ref={editRef}
        title="Edit expense"
        actions={
          <SheetActions>
            <Button
              size="icon"
              variant="destructiveSoft"
              accessibilityLabel="Delete expense"
              onPress={edit.close}
            >
              <DynamicIcon {...ICONS.delete} />
            </Button>
            <Button size="action" className="flex-1" onPress={edit.close}>
              Save changes
            </Button>
          </SheetActions>
        }
      >
        {body}
      </Sheet>
    </View>
  );
}

function BudgetRow({
  dot,
  spent,
  tone,
  label,
}: {
  dot: string;
  spent: string;
  tone: "success" | "warning" | "destructive" | "neutral";
  label: string;
}) {
  return (
    <View className="flex-row items-center gap-2.5 rounded-button border border-border px-3.5 py-3">
      <View className={`size-2 rounded-full ${dot}`} />
      <Text className="text-sm font-bold">
        {spent}{" "}
        <Text className="text-sm font-semibold text-muted-foreground">
          of ₹30,000
        </Text>
      </Text>
      <View className="min-w-2 flex-1" />
      <Badge tone={tone}>{label}</Badge>
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-3 rounded-card border border-border bg-card p-5">
      <Text variant="section">{title}</Text>
      {children}
    </View>
  );
}
