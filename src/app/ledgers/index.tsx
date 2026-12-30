import { useRouter } from "expo-router";
import { Fragment } from "react";

import { LedgerRow } from "@/components/ledgers/ledger-row";
import { LEDGERS_HINT } from "@/components/ledgers/labels";
import {
  HeaderActionButton,
  SettingsFootnote,
  SettingsPage,
} from "@/components/settings/settings-parts";
import { Card } from "@/components/ui/card";
import { ListDivider } from "@/components/ui/list-row";
import { useLedgers, useToday } from "@/data";

/**
 * Manage → Ledgers (canvas Ledgers): every ledger with the active one marked. + makes a new
 * one and a tap edits one. Switching happens on Home, never here.
 */
export default function Ledgers() {
  const router = useRouter();
  const today = useToday();
  const ledgers = useLedgers(today);
  const open = (id: string) =>
    router.navigate({ pathname: "/ledgers/[id]", params: { id } });

  return (
    <SettingsPage
      title="Ledgers"
      className="gap-3"
      action={
        <HeaderActionButton
          icon="add"
          accessibilityLabel="New ledger"
          onPress={() => open("new")}
        />
      }
    >
      <Card variant="list" className="overflow-hidden">
        {ledgers.map((overview, i) => (
          <Fragment key={overview.ledger.id}>
            {i > 0 ? <ListDivider className="ml-16" /> : null}
            <LedgerRow
              overview={overview}
              onPress={() => open(overview.ledger.id)}
            />
          </Fragment>
        ))}
      </Card>
      <SettingsFootnote>{LEDGERS_HINT}</SettingsFootnote>
    </SettingsPage>
  );
}
