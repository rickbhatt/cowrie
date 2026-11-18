import { migrate } from "drizzle-orm/expo-sqlite/migrator";
import { useDrizzleStudio } from "expo-drizzle-studio-plugin";
import { useEffect, useState, type ReactNode } from "react";
import { View } from "react-native";

import { Text } from "@/components/ui/text";

import { db, expoDb } from "./client";
import migrations from "./migrations/migrations";
import { seedDatabase } from "./seed";

type DatabaseState =
  | { status: "pending" }
  | { status: "ready" }
  | { status: "error"; error: Error };

/** Applies pending migrations, then the idempotent first-launch seed. */
async function prepareDatabase() {
  await migrate(db, migrations);
  seedDatabase(db);
}

function useDatabase(): DatabaseState {
  const [state, setState] = useState<DatabaseState>({ status: "pending" });

  useEffect(() => {
    prepareDatabase().then(
      () => setState({ status: "ready" }),
      (error: unknown) =>
        setState({
          status: "error",
          error: error instanceof Error ? error : new Error(String(error)),
        }),
    );
  }, []);

  return state;
}

/**
 * Prepares the database (migrations + seed) before rendering the app. In dev it also
 * exposes the DB to Drizzle Studio (Expo CLI: shift+m → expo-drizzle-studio-plugin);
 * the hook is a no-op in production builds.
 */
export function DatabaseGate({ children }: { children: ReactNode }) {
  useDrizzleStudio(expoDb);
  const state = useDatabase();

  if (state.status === "error") {
    return (
      <View className="bg-background flex-1 items-center justify-center gap-2 px-6">
        <Text variant="h4">Couldn’t open your data</Text>
        <Text variant="muted">{state.error.message}</Text>
      </View>
    );
  }

  if (state.status === "pending") {
    return <View className="bg-background flex-1" />;
  }

  return children;
}
