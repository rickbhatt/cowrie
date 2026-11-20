import { Tabs } from "expo-router/tabs";

import { CyclePickerSheet } from "@/components/cycles/cycle-picker-sheet";
import { DeleteExpenseDialog } from "@/components/expenses/expense-actions";
import { DeleteIncomeDialog } from "@/components/income/income-actions";
import { EntrySheets } from "@/components/navigation/entry-sheets";
import { TabBar } from "@/components/navigation/tab-bar";

export default function TabsLayout() {
  return (
    <>
      <Tabs
        tabBar={(props) => <TabBar {...props} />}
        screenOptions={{ headerShown: false }}
      >
        <Tabs.Screen name="index" options={{ title: "Home" }} />
        <Tabs.Screen name="expenses" options={{ title: "Expenses" }} />
        <Tabs.Screen name="insights" options={{ title: "Insights" }} />
        <Tabs.Screen name="settings" options={{ title: "Settings" }} />
      </Tabs>
      <EntrySheets />
      <CyclePickerSheet />
      <DeleteExpenseDialog />
      <DeleteIncomeDialog />
    </>
  );
}
