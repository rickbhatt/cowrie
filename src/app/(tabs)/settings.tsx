import { Link } from "expo-router";

import { PlaceholderScreen } from "@/components/placeholder-screen";
import { Text } from "@/components/ui/text";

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
        </>
      )}
    </PlaceholderScreen>
  );
}
