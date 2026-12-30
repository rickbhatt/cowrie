import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { LedgerForm } from "@/components/ledgers/ledger-form";
import { SettingsPage } from "@/components/settings/settings-parts";
import { EmptyState } from "@/components/ui/empty-state";
import { useLedgers, useToday } from "@/data";
import { ICONS } from "@/theme";

/** Edit ledger, or New ledger for the id "new". */
export default function LedgerScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const today = useToday();
  const ledgers = useLedgers(today);
  const overview = ledgers.find(({ ledger }) => ledger.id === id) ?? null;
  // Deleting the ledger leaves this screen; until it's gone, keep it blank rather than flash
  // "Ledger not found".
  const [deleted, setDeleted] = useState(false);

  if (deleted) return <View className="flex-1 bg-background" />;
  if (!overview && id !== "new") {
    return (
      <SettingsPage title="Edit ledger" backTo="/ledgers">
        <EmptyState
          icon={ICONS.ledgers}
          title="Ledger not found"
          description="It may have been deleted."
          actionLabel="Back to Ledgers"
          actionIcon={null}
          onAction={() =>
            router.canGoBack() ? router.back() : router.replace("/ledgers")
          }
        />
      </SettingsPage>
    );
  }
  return (
    <LedgerForm
      key={id}
      overview={overview}
      ledgers={ledgers}
      today={today}
      onDeleted={() => setDeleted(true)}
    />
  );
}
