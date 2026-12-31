import { useRouter } from "expo-router";
import { useState } from "react";
import { Keyboard, View } from "react-native";
import { KeyboardStickyView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  SettingsFootnote,
  SettingsPage,
} from "@/components/settings/settings-parts";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { TextInput } from "@/components/ui/text-input";
import {
  formatInviteCode,
  INVITE_CODE_LENGTH,
  parseInviteCode,
} from "@/domain/invites";

const showCode = (text: string) => formatInviteCode(parseInviteCode(text));

/** Join a ledger, first step (canvas LedgerJoin): the code. A pasted invite link works too. */
export default function JoinCode() {
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const [text, setText] = useState("");
  const code = parseInviteCode(text);
  const complete = code.length === INVITE_CODE_LENGTH;

  const submit = () => {
    if (!complete) return;
    Keyboard.dismiss();
    router.navigate({ pathname: "/join/[code]", params: { code } });
  };

  return (
    <SettingsPage
      title="Join a ledger"
      backTo="/ledgers"
      className="gap-3"
      keyboardOffset={88}
      footer={
        <KeyboardStickyView offset={{ closed: 0, opened: bottom }}>
          <View
            className="flex-row bg-background px-screen pt-2"
            style={{ paddingBottom: bottom + 12 }}
          >
            <Button
              size="action"
              className="flex-1"
              labelClassName="font-extrabold"
              disabled={!complete}
              onPress={submit}
            >
              Continue
            </Button>
          </View>
        </KeyboardStickyView>
      }
    >
      <View className="h-[76px] justify-center gap-0.5 rounded-button border-[1.5px] border-ink bg-raised px-4">
        <Text className="text-xs font-bold text-muted-foreground">
          Invite code
        </Text>
        <TextInput
          accessibilityLabel="Invite code"
          value={text}
          format={showCode}
          onChangeText={setText}
          onSubmitEditing={submit}
          placeholder="6 letters"
          autoFocus
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect={false}
          returnKeyType="go"
          className="h-9 text-[26px] font-extrabold tracking-[4px]"
        />
      </View>
      <SettingsFootnote>
        Ask the ledger’s owner for the code, or open the invite link they sent
        you.
      </SettingsFootnote>
    </SettingsPage>
  );
}
