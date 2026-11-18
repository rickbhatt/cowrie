import { Text, View } from "react-native";

import { Button } from "@/components/ui/button";

export default function Index() {
  return (
    <View className="flex-1 items-center justify-center gap-4 bg-white px-6 dark:bg-black">
      <Text className="text-3xl font-semibold text-neutral-900 dark:text-white">
        NativeWind is working
      </Text>
      <Button onPress={() => console.log("pressed")}>Default</Button>
      <Button variant="secondary" onPress={() => console.log("sec pressed")}>
        Secondary
      </Button>
      <Button variant="outline" onPress={() => console.log("out pressed")}>
        Outline
      </Button>
      <Button variant="ghost" onPress={() => console.log("gh pressed")}>
        Ghost
      </Button>
      <Button disabled>Disabled</Button>
    </View>
  );
}
