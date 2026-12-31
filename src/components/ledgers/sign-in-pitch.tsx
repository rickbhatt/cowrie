import { useState } from "react";
import { View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import { signInWithGoogle } from "@/components/settings/google-sign-in";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { canShare } from "@/data";
import { showSnackbar } from "@/stores/snackbar.store";
import { ICONS } from "@/theme";

import { SIGN_IN_NOTE } from "./labels";

/** Why shared ledgers need an account (canvas LedgerInvite, signed out). */
export function SignInPitch() {
  return (
    <View className="items-center gap-3.5 py-2">
      <View className="size-20 items-center justify-center rounded-[26px] border-2 border-ink bg-lilac">
        <DynamicIcon {...ICONS.ledgers} size={36} className="text-foreground" />
      </View>
      <Text className="text-center text-[15px] leading-[22px] text-muted-foreground">
        {SIGN_IN_NOTE}
      </Text>
    </View>
  );
}

/** Signs in with Google; `onDone` runs once shared ledgers can be used. */
export function ContinueWithGoogle({ onDone }: { onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const signIn = async () => {
    setBusy(true);
    const account = await signInWithGoogle();
    setBusy(false);
    if (!account) return;
    if (canShare()) onDone();
    else {
      // Google worked, Cowrie's server didn't.
      showSnackbar({
        message:
          "Couldn’t reach the server. Check your connection and try again.",
        tone: "error",
      });
    }
  };
  return (
    <Button
      size="action"
      className="flex-1"
      labelClassName="font-extrabold"
      disabled={busy}
      onPress={() => void signIn()}
    >
      {busy ? "Signing in…" : "Continue with Google"}
    </Button>
  );
}
