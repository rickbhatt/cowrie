import { Fragment, useState } from "react";
import { View } from "react-native";

import { DynamicIcon } from "@/components/dynamic-icon";
import { SettingsFootnote } from "@/components/settings/settings-parts";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  StyledPressableOpacity,
  StyledPressableScale,
} from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ListDivider, ListSectionLabel } from "@/components/ui/list-row";
import { Text } from "@/components/ui/text";
import { removeMember } from "@/data";
import { triggerHaptic } from "@/lib/haptics";
import { reportError } from "@/lib/sentry";
import { showSnackbar } from "@/stores/snackbar.store";
import { ICONS } from "@/theme";
import type { LedgerOverview, LedgerPerson } from "@/types";

import {
  firstName,
  inviteRowCaption,
  MEMBER_LIMIT,
  memberCaption,
  memberRemovedMessage,
  MEMBERS_NOTE,
  removeMemberDescription,
} from "./labels";
import { avatarsOf, MemberAvatar } from "./member-avatar";

/** The row that opens the invite sheet; it says so when the ledger is full. */
function InviteRow({
  people,
  onPress,
}: {
  people: number;
  onPress: () => void;
}) {
  const full = people >= MEMBER_LIMIT;
  const caption = inviteRowCaption(people);
  return (
    <StyledPressableOpacity
      accessibilityRole="button"
      accessibilityLabel={`Invite people, ${caption}`}
      accessibilityState={{ disabled: full }}
      disabled={full}
      onPress={() => {
        triggerHaptic("light");
        onPress();
      }}
      className="min-h-[60px] flex-row items-center gap-3 px-4 py-2.5"
    >
      <View
        className={
          full
            ? "size-9 items-center justify-center rounded-full border-[1.5px] border-disabled-border bg-disabled"
            : "size-9 items-center justify-center rounded-full border-[1.5px] border-on-accent bg-primary"
        }
      >
        <DynamicIcon
          {...ICONS.add}
          size={20}
          className={full ? "text-disabled-foreground" : "text-on-accent"}
        />
      </View>
      <View className="min-w-0 flex-1 gap-0.5">
        <Text className="text-[15px] font-extrabold">Invite people</Text>
        <Text className="text-xs font-semibold text-muted-foreground">
          {caption}
        </Text>
      </View>
      {full ? null : (
        <DynamicIcon
          {...ICONS.chevronRight}
          size={16}
          className="text-foreground"
        />
      )}
    </StyledPressableOpacity>
  );
}

/**
 * Who's in a ledger (canvas LedgerEdit): the owner, then the others as they joined. The owner
 * can invite people and, after a confirmation, remove them.
 */
export function MembersSection({
  overview: { ledger, isOwner, members },
  onInvite,
}: {
  overview: LedgerOverview;
  /** The owner's screen passes it. */
  onInvite?: () => void;
}) {
  const avatars = avatarsOf(members);
  const [asked, setAsked] = useState(false);
  /** Who the dialog is about, kept while it fades out. */
  const [person, setPerson] = useState<LedgerPerson | null>(null);

  const remove = () => {
    setAsked(false);
    if (!person) return;
    try {
      removeMember(ledger.id, person.userId);
    } catch (error) {
      reportError("Couldn't remove a member", error);
      showSnackbar({
        message: `Couldn’t remove ${firstName(person.name)}`,
        tone: "error",
      });
      return;
    }
    triggerHaptic("medium");
    showSnackbar({
      message: memberRemovedMessage(person.name, ledger.name),
      tone: "success",
    });
  };

  return (
    <View className="gap-2">
      <ListSectionLabel>Members</ListSectionLabel>
      <Card variant="list">
        {members.map((member, i) => (
          <Fragment key={member.userId}>
            {i > 0 ? <ListDivider className="ml-16" /> : null}
            <View className="min-h-[60px] flex-row items-center gap-3 px-4 py-2.5">
              <MemberAvatar person={avatars[i]} />
              <View accessible className="min-w-0 flex-1 gap-0.5">
                <Text className="text-[15px] font-bold" numberOfLines={1}>
                  {member.isYou ? "You" : member.name}
                </Text>
                <Text className="text-xs font-semibold text-muted-foreground">
                  {memberCaption(member)}
                </Text>
              </View>
              {isOwner && !member.isOwner ? (
                <StyledPressableScale
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${firstName(member.name)}`}
                  hitSlop={4}
                  onPress={() => {
                    triggerHaptic("light");
                    setPerson(member);
                    setAsked(true);
                  }}
                  className="size-9 items-center justify-center rounded-chip border-[1.5px] border-ink bg-raised"
                >
                  <DynamicIcon {...ICONS.remove} size={18} />
                </StyledPressableScale>
              ) : null}
            </View>
          </Fragment>
        ))}
        {isOwner && onInvite ? (
          <>
            <ListDivider className="ml-16" />
            <InviteRow people={members.length} onPress={onInvite} />
          </>
        ) : null}
      </Card>
      <SettingsFootnote>{MEMBERS_NOTE}</SettingsFootnote>

      <AlertDialog open={asked} onOpenChange={setAsked}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {`Remove ${firstName(person?.name ?? "")}?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {removeMemberDescription(person?.name ?? "", ledger.name)}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              <Text>Cancel</Text>
            </AlertDialogCancel>
            <AlertDialogAction variant="destructive" onPress={remove}>
              <Text>Remove</Text>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </View>
  );
}
