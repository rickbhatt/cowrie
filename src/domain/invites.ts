/** An invite code's length, without the space it's shown with. */
export const INVITE_CODE_LENGTH = 6;

/**
 * The page an invite link opens (docs/join.html): it shows the code and opens the app. The
 * code is in the fragment, which browsers don't send to the server.
 */
const INVITE_PAGE = "https://rickbhatt.github.io/cowrie/join";

/** "K7M4QX" as people read it: "K7M 4QX". */
export function formatInviteCode(code: string): string {
  return code.length > 3 ? `${code.slice(0, 3)} ${code.slice(3)}` : code;
}

/** The code in what was typed or pasted: any case and spacing, or a whole invite link. */
export function parseInviteCode(text: string): string {
  const afterHash = text.includes("#") ? (text.split("#").pop() ?? "") : text;
  return afterHash
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, "")
    .slice(0, INVITE_CODE_LENGTH);
}

export function inviteLink(code: string): string {
  return `${INVITE_PAGE}#${code}`;
}

/**
 * The screen an invite link opens in the app: the ledger's preview, or typing the code if the
 * link has none. Null for any other link. App Links hand over the web address itself; the web
 * page's own button opens `cowrie://join/K7M4QX`.
 */
export function inviteRoute(url: string): string | null {
  const [address, hash = ""] = url.split("#");
  const page = address.split("?")[0].replace(/(\.html|\/)$/, "");
  const inApp = /^cowrie:\/\/join(?:\/([^/]*))?$/.exec(page);
  if (!inApp && page !== INVITE_PAGE) return null;
  const code = parseInviteCode(inApp ? (inApp[1] ?? "") : hash);
  return code.length === INVITE_CODE_LENGTH ? `/join/${code}` : "/join";
}

/** What Share link sends: the link, and the code for someone who'd rather type it. */
export function inviteMessage(ledger: string, code: string): string {
  return `Join “${ledger}” on Cowrie: ${inviteLink(code)}\n\nOr enter the code ${formatInviteCode(code)} in Manage › Ledgers.`;
}
