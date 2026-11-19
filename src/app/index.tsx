import { Link } from "expo-router";
import { View } from "react-native";

import { Text } from "@/components/ui/text";

// Placeholder Home route. The real Home (T10) replaces this once the tab
// shell (T08) is in place.
export default function Home() {
  return (
    <View className="flex-1 items-center justify-center gap-2 bg-background px-6">
      <Text variant="title">WalletTrace</Text>
      <Text variant="muted">Home is coming soon</Text>
      {__DEV__ && (
        <>
          <Link href="/dev/theme" className="mt-4">
            <Text className="font-bold text-brand-text">Theme demo</Text>
          </Link>
          <Link href="/dev/ui">
            <Text className="font-bold text-brand-text">UI kit demo</Text>
          </Link>
        </>
      )}
    </View>
  );
}
