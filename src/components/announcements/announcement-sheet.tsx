import { useIsFocused } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { KeyboardController } from "react-native-keyboard-controller";

import {
  Sheet,
  SheetActions,
  useControlledSheet,
} from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { markAnnouncementsSeen, useSeenAnnouncements } from "@/data";
import { isOverlayOpen } from "@/lib/overlays";
import { useHelpStore } from "@/stores/help.store";
import type { Announcement } from "@/types";

import { ANNOUNCEMENTS } from "./content";
import { dueAnnouncements } from "./due";

/**
 * How often Home checks whether the sheet can come up. The first check waits this long too,
 * so Home has settled (and a sheet opened straight away, like Add expense, has registered).
 */
const CHECK_MS = 1500;

/** Whether the screen is free: no sheet, dialog, menu, date picker or keyboard up. */
function screenIsFree(): boolean {
  return (
    !isOverlayOpen() &&
    !useHelpStore.getState().open &&
    !KeyboardController.isVisible()
  );
}

function AnnouncementBody({ announcement }: { announcement: Announcement }) {
  return (
    <View className="gap-1.5">
      {announcement.points.map((point) => (
        <View key={point} className="flex-row gap-2">
          <Text className="text-sm leading-5 font-semibold text-muted-foreground">
            •
          </Text>
          <Text className="flex-1 text-sm leading-5 font-semibold text-muted-foreground">
            {point}
          </Text>
        </View>
      ))}
    </View>
  );
}

/**
 * Tells the user about features they haven't seen: one sheet for every unseen announcement,
 * closed only by "Got it", which marks them seen. Mounted by Home; it comes up while Home is
 * on screen and nothing else (sheet, dialog, menu, keyboard) is up, so it never covers what
 * the user is doing.
 */
export function AnnouncementSheet() {
  const seen = useSeenAnnouncements();
  const due = useMemo(() => dueAnnouncements(ANNOUNCEMENTS, seen), [seen]);
  const focused = useIsFocused();
  const [open, setOpen] = useState(false);
  /** What the sheet shows, kept while it slides away. */
  const [showing, setShowing] = useState<readonly Announcement[]>([]);
  /** Closed with "Got it" this run, so a failed save doesn't bring them straight back. */
  const dismissed = useRef(new Set<string>());
  const sheet = useControlledSheet(open, () => setOpen(false));

  useEffect(() => {
    const pending = due.filter((a) => !dismissed.current.has(a.id));
    if (!focused || open || pending.length === 0) return;
    const timer = setInterval(() => {
      if (!screenIsFree()) return;
      clearInterval(timer);
      setShowing(pending);
      setOpen(true);
    }, CHECK_MS);
    return () => clearInterval(timer);
  }, [due, focused, open]);

  const gotIt = () => {
    const ids = showing.map((a) => a.id);
    for (const id of ids) dismissed.current.add(id);
    setOpen(false);
    try {
      markAnnouncementsSeen(ids);
    } catch {
      // Not saved: it shows again next launch, which is harmless.
    }
  };

  const single = showing.length === 1 ? showing[0] : undefined;

  return (
    <Sheet
      {...sheet}
      dismissible={false}
      title={single ? single.title : "What's new"}
      actions={
        <SheetActions>
          <Button
            size="action"
            className="flex-1"
            labelClassName="font-extrabold"
            onPress={gotIt}
          >
            Got it
          </Button>
        </SheetActions>
      }
    >
      {single ? (
        <AnnouncementBody announcement={single} />
      ) : (
        <View className="gap-4">
          {showing.map((announcement) => (
            <View key={announcement.id} className="gap-1">
              <Text role="heading" className="text-[15px] font-extrabold">
                {announcement.title}
              </Text>
              <AnnouncementBody announcement={announcement} />
            </View>
          ))}
        </View>
      )}
    </Sheet>
  );
}
