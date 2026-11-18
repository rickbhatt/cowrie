import "@/global.css";

import { Stack } from "expo-router";
import { PressablesConfig } from "pressto";
import { GestureHandlerRootView } from "react-native-gesture-handler";

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <PressablesConfig
        animationType="spring"
        config={{ minScale: 0.96, activeOpacity: 0.6 }}
      >
        <Stack />
      </PressablesConfig>
    </GestureHandlerRootView>
  );
}
