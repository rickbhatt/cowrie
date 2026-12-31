import { useEffect, useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Text } from "@/components/ui/text";
import {
  dismissRemovedFromLedger,
  onMemberJoined,
  useRemovedFromLedger,
} from "@/data";
import { screenIsFree } from "@/lib/screen-free";
import { showSnackbar } from "@/stores/snackbar.store";
import type { RemovedFromLedger } from "@/types";

import { memberJoinedMessage, removedFromLedgerDescription } from "./labels";

/** How often it checks whether the dialog can come up without covering something. */
const CHECK_MS = 1000;

/**
 * What sync finds out about the people in shared ledgers: a snackbar when someone joins one of
 * the user's own, and a dialog when an owner has removed the user from theirs. The dialog
 * waits until no sheet or dialog is up, and stays due until it's closed with "Got it".
 */
export function MembershipNotices() {
  const removed = useRemovedFromLedger();
  const [open, setOpen] = useState(false);
  /** What the dialog says, kept while it fades out. */
  const [showing, setShowing] = useState<RemovedFromLedger | null>(null);

  useEffect(
    () =>
      onMemberJoined(({ person, ledger }) =>
        showSnackbar({
          message: memberJoinedMessage(person, ledger),
          tone: "success",
          icon: "ledgers",
        }),
      ),
    [],
  );

  useEffect(() => {
    if (!removed || open) return;
    const timer = setInterval(() => {
      if (!screenIsFree()) return;
      clearInterval(timer);
      setShowing(removed);
      setOpen(true);
    }, CHECK_MS);
    return () => clearInterval(timer);
  }, [removed, open]);

  const gotIt = () => {
    setOpen(false);
    if (showing) dismissRemovedFromLedger(showing.ledgerId);
  };

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) gotIt();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {`You were removed from ${showing?.ledger ?? ""}`}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {removedFromLedgerDescription(
              showing?.owner ?? "",
              showing?.ledger ?? "",
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction level="accent" onPress={gotIt}>
            <Text>Got it</Text>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
