import * as Clipboard from "expo-clipboard";
import { useEffect, useState } from "react";
import { ActivityIndicator, Share, View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import {
  Sheet,
  SheetActions,
  useControlledSheet,
} from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { createInvite, InviteError, useCanShare } from "@/data";
import { formatInviteCode, inviteMessage } from "@/domain/invites";
import { triggerHaptic } from "@/lib/haptics";
import { showSnackbar } from "@/stores/snackbar.store";
import { ICONS, useThemeColors } from "@/theme";
import type { Invite, Ledger } from "@/types";

import { inviteCaption, inviteNote } from "./labels";
import { ContinueWithGoogle, SignInPitch } from "./sign-in-pitch";

type Result = { invite: Invite } | { error: InviteError };

/** Asks for an invite while the sheet is up; undefined until there's an answer. */
function useInvite(
  ledgerId: string,
  wanted: boolean,
): { result: Result | undefined; retry: () => void } {
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<{ attempt: number; result: Result }>();

  useEffect(() => {
    if (!wanted) return;
    let stale = false;
    createInvite(ledgerId).then(
      (invite) => {
        if (!stale) setAnswer({ attempt, result: { invite } });
      },
      (error: InviteError) => {
        if (!stale) setAnswer({ attempt, result: { error } });
      },
    );
    return () => {
      stale = true;
    };
  }, [ledgerId, wanted, attempt]);

  return {
    result: answer?.attempt === attempt ? answer.result : undefined,
    retry: () => setAttempt((n) => n + 1),
  };
}

/** The code on its dashed ticket, or a spinner while it's on its way. */
function CodeCard({
  invite,
  people,
}: {
  invite: Invite | undefined;
  people: number;
}) {
  const colors = useThemeColors();
  return (
    <View className="min-h-[126px] items-center justify-center gap-1.5 rounded-card border-2 border-dashed border-ink bg-card p-5">
      {invite ? (
        <>
          <Text className="text-xs font-bold text-muted-foreground">
            Invite code
          </Text>
          <Text
            accessibilityLabel={`Invite code ${[...invite.code].join(" ")}`}
            className="text-4xl font-extrabold tracking-[4px]"
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatInviteCode(invite.code)}
          </Text>
          <Text className="text-xs font-semibold text-muted-foreground">
            {inviteCaption(invite, people)}
          </Text>
        </>
      ) : (
        <ActivityIndicator
          accessibilityLabel="Getting a code"
          color={colors.brand}
        />
      )}
    </View>
  );
}

/**
 * Invite to a ledger (canvas LedgerInvite): a code to copy or a link to share. Opening it
 * makes the ledger a shared one, so signed out it asks to sign in first.
 */
export function InviteSheet({
  open,
  onClose,
  ledger,
  people,
}: {
  open: boolean;
  onClose: () => void;
  ledger: Pick<Ledger, "id" | "name">;
  /** How many are in it, live: the spots left go down as people join. */
  people: number;
}) {
  const sheet = useControlledSheet(open, onClose);
  const signedIn = useCanShare();
  const { result, retry } = useInvite(ledger.id, open && signedIn);
  const error = result && "error" in result ? result.error : null;
  const invite = result && "invite" in result ? result.invite : undefined;
  const needsSignIn = !signedIn || error?.problem === "signed_out";

  const copy = async (code: string) => {
    await Clipboard.setStringAsync(formatInviteCode(code));
    triggerHaptic("success");
    showSnackbar({ message: "Code copied", tone: "success", icon: "copy" });
  };
  const share = async (code: string) => {
    try {
      await Share.share({ message: inviteMessage(ledger.name, code) });
    } catch {
      showSnackbar({ message: "Couldn’t open sharing", tone: "error" });
    }
  };

  const actions = () => {
    if (needsSignIn) return <ContinueWithGoogle onDone={retry} />;
    if (error) {
      const retries = error.problem === "offline" || error.problem === "failed";
      return (
        <Button
          size="action"
          className="flex-1"
          labelClassName="font-extrabold"
          onPress={retries ? retry : onClose}
        >
          {retries ? "Try again" : "Close"}
        </Button>
      );
    }
    return (
      <>
        <Button
          variant="lilac"
          accessibilityLabel="Copy code"
          size="action"
          className="flex-1"
          disabled={!invite}
          onPress={() => invite && void copy(invite.code)}
        >
          <DynamicIcon {...ICONS.copy} size={18} />
          <Text>Copy code</Text>
        </Button>
        <Button
          size="action"
          accessibilityLabel="Share link"
          className="flex-1"
          disabled={!invite}
          onPress={() => invite && void share(invite.code)}
        >
          <DynamicIcon {...ICONS.share} size={18} />
          <Text>Share link</Text>
        </Button>
      </>
    );
  };

  return (
    <Sheet
      {...sheet}
      title={needsSignIn ? "Sign in to share" : `Invite to ${ledger.name}`}
      actions={<SheetActions>{actions()}</SheetActions>}
    >
      {needsSignIn ? (
        <SignInPitch />
      ) : error ? (
        <Text className="py-2 text-[15px] leading-[22px] text-muted-foreground">
          {error.problem === "locked"
            ? "Sharing a ledger needs Cowrie Plus."
            : error.message}
        </Text>
      ) : (
        <>
          <CodeCard invite={invite} people={people} />
          <Text className="text-[15px] leading-[22px] text-muted-foreground">
            {inviteNote(ledger.name)}
          </Text>
        </>
      )}
    </Sheet>
  );
}
