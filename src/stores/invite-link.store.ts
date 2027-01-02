import { useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import { create } from "zustand";

import { closeSheets } from "./open-sheets.store";

type InviteLinkStore = {
  /** The join screen of the last invite link, until the app has dealt with it. */
  route: string | null;
  /** First-time setup is on screen: the join screens can't open yet. */
  settingUp: boolean;
};

const useInviteLinkStore = create<InviteLinkStore>(() => ({
  route: null,
  settingUp: false,
}));

/**
 * An invite link came in, for the join screen `route`. Closes open sheets, which would cover
 * that screen. Returns whether the router should open it now: a link tapped during first-time
 * setup waits for it to finish instead (`useInviteLinkAfterSetup`).
 */
export function receiveInviteLink(route: string): boolean {
  closeSheets();
  useInviteLinkStore.setState({ route });
  return !useInviteLinkStore.getState().settingUp;
}

/**
 * Opens an invite link that came in before or during first-time setup once that's done. Mount
 * once, with the app's routes. Any other link is the router's to open, and is only forgotten.
 */
export function useInviteLinkAfterSetup(settingUp: boolean): void {
  const router = useRouter();
  const route = useInviteLinkStore((s) => s.route);
  const waited = useRef(false);
  useEffect(() => {
    useInviteLinkStore.setState({ settingUp });
    if (settingUp) {
      waited.current = true;
      return;
    }
    const open = waited.current;
    waited.current = false;
    if (!route) return;
    useInviteLinkStore.setState({ route: null });
    if (open) router.push(route as never);
  }, [settingUp, route, router]);
}
