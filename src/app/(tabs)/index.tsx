import { Link } from "expo-router";

import { PlaceholderScreen } from "@/components/placeholder-screen";
import { Text } from "@/components/ui/text";

// Placeholder Home tab; the real Home is T10.
export default function Home() {
  return (
    <PlaceholderScreen title="WalletTrace">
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
    </PlaceholderScreen>
  );
}
