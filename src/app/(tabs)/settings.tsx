import { Link } from "expo-router";
import { View } from "react-native";

import { PlaceholderScreen } from "@/components/placeholder-screen";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import {
  addSampleExpenses,
  addSampleHistory,
  removeSampleExpenses,
  removeSampleHistory,
  useSampleExpenseCount,
  useSampleHistoryCount,
  useToday,
} from "@/data";
import { showSnackbar } from "@/stores/snackbar.store";

// Placeholder Settings tab; the screen is T18.
export default function Settings() {
  return (
    <PlaceholderScreen title="Settings">
      {__DEV__ && (
        <>
          <Link href="/dev/theme" className="mt-4">
            <Text className="font-bold text-brand-text">Theme demo</Text>
          </Link>
          <Link href="/dev/ui">
            <Text className="font-bold text-brand-text">UI kit demo</Text>
          </Link>
          <SampleData />
        </>
      )}
    </PlaceholderScreen>
  );
}

/**
 * Dev only: fill the app with sample expenses, or with earlier cycles (income and spending)
 * for the cycle history, and take exactly those out again.
 */
function SampleData() {
  const today = useToday();
  const count = useSampleExpenseCount();
  const historyCount = useSampleHistoryCount();
  return (
    <View className="mt-4 w-full gap-2">
      <Button
        variant="tonal"
        size="action"
        onPress={() => {
          const added = addSampleExpenses(today);
          showSnackbar({ message: `Added ${added} sample expenses` });
        }}
      >
        Add sample expenses
      </Button>
      {count > 0 ? (
        <Button
          variant="destructiveSoft"
          size="action"
          onPress={() => {
            const removed = removeSampleExpenses();
            showSnackbar({ message: `Removed ${removed} sample expenses` });
          }}
        >
          {`Remove ${count} sample expenses`}
        </Button>
      ) : null}
      <Button
        variant="tonal"
        size="action"
        onPress={() => {
          const added = addSampleHistory();
          showSnackbar({ message: `Added ${added} earlier cycles` });
        }}
      >
        Add sample history
      </Button>
      {historyCount > 0 ? (
        <Button
          variant="destructiveSoft"
          size="action"
          onPress={() => {
            const removed = removeSampleHistory();
            showSnackbar({ message: `Removed ${removed} sample cycles` });
          }}
        >
          {`Remove ${historyCount} sample cycles`}
        </Button>
      ) : null}
    </View>
  );
}
