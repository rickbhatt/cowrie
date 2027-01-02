import { useLocalSearchParams, useRouter } from "expo-router";
import { Fragment, useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DynamicIcon } from "@/components/dynamic-icon";
import { joinedMessage, previewCaption } from "@/components/ledgers/labels";
import { AvatarStack } from "@/components/ledgers/member-avatar";
import {
  ContinueWithGoogle,
  SignInPitch,
} from "@/components/ledgers/sign-in-pitch";
import { SettingsPage } from "@/components/settings/settings-parts";
import { Button, StyledPressableScale } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { LedgerTile } from "@/components/ui/icon-tile";
import { ListDivider, ListSectionLabel } from "@/components/ui/list-row";
import { Text } from "@/components/ui/text";
import {
  InviteError,
  joinLedger,
  previewInvite,
  setActiveLedger,
  useCanShare,
  useToday,
} from "@/data";
import { parseInviteCode } from "@/domain/invites";
import { triggerHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import { resetTabs } from "@/stores/reset-tabs";
import { showSnackbar } from "@/stores/snackbar.store";
import { ICONS, useThemeColors } from "@/theme";
import type { AppIcon, InvitePreview } from "@/types";

type Result = { preview: InvitePreview } | { error: InviteError };

/** What the code is for; undefined until there's an answer. */
function usePreview(
  code: string,
  signedIn: boolean,
): { result: Result | undefined; retry: () => void } {
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<{ key: string; result: Result }>();
  const key = `${code}:${attempt}`;

  useEffect(() => {
    if (!signedIn) return;
    let stale = false;
    previewInvite(code).then(
      (preview) => {
        if (!stale) setAnswer({ key, result: { preview } });
      },
      (error: InviteError) => {
        if (!stale) setAnswer({ key, result: { error } });
      },
    );
    return () => {
      stale = true;
    };
  }, [code, key, signedIn]);

  return {
    result: answer?.key === key ? answer.result : undefined,
    retry: () => setAttempt((n) => n + 1),
  };
}

/** The ledger as its card before joining: who invited, and who's in it. */
function PreviewCard({ preview }: { preview: InvitePreview }) {
  const { name, icon, color, ownerName, initials, period } = preview;
  return (
    <Card variant="elevated" className="items-center rounded-[20px] px-5 py-6">
      <LedgerTile color={color} icon={icon} size="xl" />
      {/* As wide as the card: sized to its text, Android can cut the name's last word. */}
      <View className="gap-1 self-stretch">
        <Text
          role="heading"
          className="text-center text-[26px] leading-8 font-extrabold tracking-[-0.4px]"
        >
          {name}
        </Text>
        <Text className="text-center text-[15px] font-semibold text-muted-foreground">
          {`${ownerName} invited you`}
        </Text>
      </View>
      <View className="flex-row items-center gap-2">
        <AvatarStack
          size="sm"
          people={initials.map((initial, i) => ({
            key: String(i),
            name: initial,
            hue: i,
          }))}
        />
        <Text className="shrink text-xs font-bold text-muted-foreground">
          {previewCaption(initials.length, period)}
        </Text>
      </View>
    </Card>
  );
}

/** "What joining means", one line each. */
function Meaning({ name }: { name: string }) {
  const lines: { icon: AppIcon; text: string; good: boolean }[] = [
    { icon: "check", text: `You see and add expenses in ${name}`, good: true },
    { icon: "check", text: "Others see who added each one", good: true },
    {
      icon: "lock",
      text: "Your Personal ledger and goals stay private",
      good: false,
    },
  ];
  return (
    <View className="gap-2">
      <ListSectionLabel>What joining means</ListSectionLabel>
      <Card variant="list">
        {lines.map(({ icon, text, good }, i) => (
          <Fragment key={text}>
            {i > 0 ? <ListDivider className="ml-14" /> : null}
            <View className="min-h-[52px] flex-row items-center gap-3 px-4 py-2">
              <View
                className={cn(
                  "size-7 items-center justify-center rounded-[9px]",
                  good ? "bg-success-soft" : "bg-raised",
                )}
              >
                <DynamicIcon
                  {...ICONS[icon]}
                  size={16}
                  className={good ? "text-success" : "text-foreground"}
                />
              </View>
              <Text className="flex-1 text-[15px] font-bold">{text}</Text>
            </View>
          </Fragment>
        ))}
      </Card>
    </View>
  );
}

/**
 * Join a ledger, second step (canvas LedgerJoin): what the code is for, and Join. Invite links
 * (`cowrie://join/K7M4QX`) open here. Signed out, it asks to sign in first. Joining switches
 * the app to the ledger.
 */
export default function JoinPreview() {
  const router = useRouter();
  const colors = useThemeColors();
  const { bottom } = useSafeAreaInsets();
  const params = useLocalSearchParams<{ code: string }>();
  const code = parseInviteCode(params.code);
  const today = useToday();
  const signedIn = useCanShare();
  const { result, retry } = usePreview(code, signedIn);
  const [joining, setJoining] = useState(false);

  const preview = result && "preview" in result ? result.preview : null;
  const error = result && "error" in result ? result.error : null;
  const needsSignIn = !signedIn || error?.problem === "signed_out";

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };

  const openLedger = (ledgerId: string) => {
    resetTabs();
    setActiveLedger(ledgerId, today);
    router.dismissTo("/");
  };

  const join = async ({ ledgerId, name, joined }: InvitePreview) => {
    setJoining(true);
    try {
      const { arrived } = await joinLedger(code);
      triggerHaptic("success");
      if (arrived) openLedger(ledgerId);
      else router.dismissTo("/ledgers");
      if (joined && arrived) return;
      showSnackbar({
        message: joinedMessage(name, arrived),
        tone: "success",
        icon: "ledgers",
      });
    } catch (failure) {
      setJoining(false);
      triggerHaptic("error");
      showSnackbar({
        message:
          failure instanceof InviteError
            ? failure.message
            : "Couldn’t join the ledger",
        tone: "error",
      });
    }
  };

  const body = () => {
    if (needsSignIn) return <SignInPitch />;
    if (error) {
      const retries = error.problem === "offline" || error.problem === "failed";
      return (
        <EmptyState
          className="py-16"
          icon={ICONS.alert}
          title="Can’t join yet"
          description={error.message}
          actionLabel={retries ? "Try again" : "Enter another code"}
          actionIcon={null}
          onAction={retries ? retry : () => router.replace("/join")}
        />
      );
    }
    if (!preview) {
      return (
        <View className="items-center py-24">
          <ActivityIndicator
            size="large"
            color={colors.brand}
            accessibilityLabel="Looking up the code"
          />
        </View>
      );
    }
    return (
      <>
        <PreviewCard preview={preview} />
        <Meaning name={preview.name} />
      </>
    );
  };

  return (
    <SettingsPage
      title={needsSignIn ? "Sign in to join" : "Join a ledger"}
      className="gap-5"
      leading={
        <StyledPressableScale
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={() => {
            triggerHaptic("light");
            close();
          }}
          className="size-11 items-center justify-center rounded-icon-button border-[1.5px] border-ink bg-card"
        >
          <DynamicIcon {...ICONS.close} size={20} />
        </StyledPressableScale>
      }
      footer={
        needsSignIn || preview ? (
          <View
            className="gap-2.5 bg-background px-screen pt-2"
            style={{ paddingBottom: bottom + 12 }}
          >
            {needsSignIn || !preview ? (
              <View className="flex-row">
                <ContinueWithGoogle onDone={retry} />
              </View>
            ) : (
              <>
                <Button
                  size="action"
                  labelClassName="font-extrabold"
                  disabled={joining}
                  onPress={() => void join(preview)}
                >
                  {joining
                    ? "Joining…"
                    : `${preview.joined ? "Open" : "Join"} ${preview.name}`}
                </Button>
                <Button
                  variant="outline"
                  size="action"
                  disabled={joining}
                  onPress={close}
                >
                  Not now
                </Button>
              </>
            )}
          </View>
        ) : null
      }
    >
      {body()}
    </SettingsPage>
  );
}
