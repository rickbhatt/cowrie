import { View } from "react-native";

import { Text } from "@/components/ui/text";

// Placeholder Home route. The real Home (T10) replaces this once the tab
// shell (T08) is in place.
export default function Home() {
  return (
    <View className="flex-1 items-center justify-center gap-2 bg-background px-6">
      <Text variant="h3">WalletTrace</Text>
      <Text variant="muted">Home is coming soon</Text>
    </View>
  );
}
