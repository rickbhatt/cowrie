import { useRouter } from "expo-router";
import { Fragment } from "react";
import { View } from "react-native";

import { LedgerRow } from "@/components/ledgers/ledger-row";
import { LEDGERS_HINT, SHARE_NOTE } from "@/components/ledgers/labels";
import {
  HeaderActionButton,
  SettingsFootnote,
  SettingsPage,
} from "@/components/settings/settings-parts";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { IconTile } from "@/components/ui/icon-tile";
import { ListDivider } from "@/components/ui/list-row";
import { Text } from "@/components/ui/text";
import { useLedgers, useToday } from "@/data";
import { ICONS } from "@/theme";

/**
 * Manage → Ledgers (canvas Ledgers): every ledger with the active one marked. + makes a new
 * one, a tap edits one, and an invite code joins someone else's. Switching happens on Home,
 * never here.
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
      <Card className="mt-1">
        <View className="flex-row items-center gap-3">
          <IconTile
            glyph={ICONS.ledgers}
            size="sm"
            className="border-[1.5px] border-ink bg-lilac"
            iconClassName="text-foreground"
          />
          <Text role="heading" className="text-base font-extrabold">
            Share a ledger
          </Text>
        </View>
        <Text className="text-[13px] leading-5 font-semibold text-muted-foreground">
          {SHARE_NOTE}
        </Text>
        <Button
          variant="lilac"
          size="action"
          onPress={() => router.navigate("/join")}
        >
          Join with a code
        </Button>
      </Card>
    </SettingsPage>
  );
}
