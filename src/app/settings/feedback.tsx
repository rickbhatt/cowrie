import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { KeyboardStickyView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  SETTINGS_HREF,
  SettingsFootnote,
  SettingsPage,
} from "@/components/settings/settings-parts";
import { Button } from "@/components/ui/button";
import { TextField, TextInput } from "@/components/ui/text-input";
import { sendFeedback } from "@/data";
import { triggerHaptic } from "@/lib/haptics";
import { FeedbackUnavailableError } from "@/lib/sentry";
import { showSnackbar } from "@/stores/snackbar.store";
import { ICONS } from "@/theme";

/**
 * Settings → Feedback: a message to the developer, with an email if the user would like a
 * reply. Send sits directly above the keyboard. Only what's typed is sent (with the app's
 * version): never expenses or other money data. Offline, it's kept and sent later.
 */
export default function FeedbackSettings() {
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const empty = message.trim() === "";

  const send = () => {
    if (empty) return;
    try {
      sendFeedback({ message, email });
    } catch (error) {
      // The text stays, so nothing typed is lost.
      showSnackbar({
        message:
          error instanceof FeedbackUnavailableError
            ? "Feedback can't be sent from this build"
            : "Couldn't send feedback",
        tone: "error",
      });
      return;
    }
    triggerHaptic("success");
    showSnackbar({ message: "Thanks, feedback sent", tone: "success" });
    if (router.canGoBack()) router.back();
    else router.replace(SETTINGS_HREF);
  };

  return (
    <SettingsPage
      title="Feedback"
      backTo={SETTINGS_HREF}
      className="gap-3"
      footer={
        <KeyboardStickyView offset={{ closed: 0, opened: bottom }}>
          <View
            className="bg-background px-screen pt-2"
            style={{ paddingBottom: bottom + 12 }}
          >
            <Button
              size="action"
              labelClassName="font-extrabold"
              disabled={empty}
              onPress={send}
            >
              Send
            </Button>
          </View>
        </KeyboardStickyView>
      }
    >
      <View className="min-h-40 rounded-button border-[1.5px] border-ink bg-raised px-4 py-3">
        <TextInput
          accessibilityLabel="Your feedback"
          placeholder="What's working, what isn't, what you'd like to see"
          multiline
          autoFocus
          textAlignVertical="top"
          className="min-h-[136px] text-base leading-[22px] font-medium"
          onChangeText={setMessage}
        />
      </View>
      <TextField
        icon={ICONS.mail}
        accessibilityLabel="Email"
        placeholder="Email, if you'd like a reply"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        autoCorrect={false}
        onChangeText={setEmail}
      />
      <SettingsFootnote>
        Only what you write here and the app version are sent, never your
        expenses or income.
      </SettingsFootnote>
    </SettingsPage>
  );
}
