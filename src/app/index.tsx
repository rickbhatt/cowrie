import { View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";

export default function Index() {
  return (
    <View className="bg-background flex-1 items-center justify-center gap-4 px-6">
      <Text variant="h3">Reusables theme is working</Text>
      <Text variant="muted">Follows the system light / dark setting</Text>
      <Button onPress={() => console.log("pressed")}>Default</Button>
      <Button variant="secondary">Secondary</Button>
      <Button variant="outline">
        <DynamicIcon family="Ionicons" name="add" className="size-4" />
        <Text>Outline with icon</Text>
      </Button>
      <Button variant="destructive">
        <DynamicIcon family="Ionicons" name="trash-outline" className="size-4" />
        <Text>Destructive</Text>
      </Button>
      <Button variant="ghost">Ghost</Button>
      <Button disabled>Disabled</Button>
    </View>
  );
}
