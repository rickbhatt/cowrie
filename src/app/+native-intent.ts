import { inviteRoute } from "@/domain/invites";
import { receiveInviteLink } from "@/stores/invite-link.store";

/**
 * Invite links are web addresses (Android App Links), so they're turned into the join screens.
 * Null opens nothing: the link waits for first-time setup.
 */
export function redirectSystemPath({ path }: { path: string }): string | null {
  const route = inviteRoute(path);
  if (!route) return path;
  return receiveInviteLink(route) ? route : null;
}
