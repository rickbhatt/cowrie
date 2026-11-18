import { useMigrations } from "drizzle-orm/expo-sqlite/migrator";
import { useDrizzleStudio } from "expo-drizzle-studio-plugin";
import type { ReactNode } from "react";
import { View } from "react-native";

import { Text } from "@/components/ui/text";

import { db, expoDb } from "./client";
import migrations from "./migrations/migrations";

/**
 * Applies pending drizzle migrations before rendering the app. In dev it also
 * exposes the DB to Drizzle Studio (Expo CLI: shift+m → expo-drizzle-studio-plugin);
 * the hook is a no-op in production builds.
 */
export function MigrationsGate({ children }: { children: ReactNode }) {
  useDrizzleStudio(expoDb);
  const { success, error } = useMigrations(db, migrations);

  if (error) {
    return (
      <View className="bg-background flex-1 items-center justify-center gap-2 px-6">
        <Text variant="h4">Database migration failed</Text>
        <Text variant="muted">{error.message}</Text>
      </View>
    );
  }

  if (!success) {
    return <View className="bg-background flex-1" />;
  }

  return children;
}
