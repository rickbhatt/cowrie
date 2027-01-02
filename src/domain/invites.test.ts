import {
  formatInviteCode,
  inviteLink,
  inviteMessage,
  inviteRoute,
  parseInviteCode,
} from "./invites";

it("shows a code in two halves", () => {
  expect(formatInviteCode("K7M4QX")).toBe("K7M 4QX");
  expect(formatInviteCode("K7M")).toBe("K7M");
  expect(formatInviteCode("")).toBe("");
});

it("reads a code however it's typed or pasted", () => {
  for (const text of [
    "K7M4QX",
    " k7m 4qx ",
    "K7M-4QX",
    "K7M4QXYZ",
    inviteLink("K7M4QX"),
  ]) {
    expect(parseInviteCode(text)).toBe("K7M4QX");
  }
  expect(parseInviteCode("k7 ")).toBe("K7");
  expect(parseInviteCode("#")).toBe("");
});

it("opens an invite link on the join screens", () => {
  const page = "https://rickbhatt.github.io/cowrie/join";
  expect(inviteRoute(inviteLink("K7M4QX"))).toBe("/join/K7M4QX");
  expect(inviteRoute(`${page}.html#k7m4qx`)).toBe("/join/K7M4QX");
  expect(inviteRoute(`${page}?from=chat#K7M4QX`)).toBe("/join/K7M4QX");
  expect(inviteRoute(page)).toBe("/join");
  expect(inviteRoute(`${page}#K7M`)).toBe("/join");
  // The web page's Open button.
  expect(inviteRoute("cowrie://join/K7M4QX")).toBe("/join/K7M4QX");
  expect(inviteRoute("cowrie://join/")).toBe("/join");
});

it("leaves every other link alone", () => {
  for (const url of [
    "cowrie://ledgers",
    "cowrie://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081",
    "https://rickbhatt.github.io/cowrie/privacy",
    "https://example.com/cowrie/join#K7M4QX",
    "",
  ]) {
    expect(inviteRoute(url)).toBeNull();
  }
});

it("keeps the code out of what the page's server sees", () => {
  expect(new URL(inviteLink("K7M4QX")).hash).toBe("#K7M4QX");
  expect(inviteMessage("Goa trip", "K7M4QX")).toContain(inviteLink("K7M4QX"));
  expect(inviteMessage("Goa trip", "K7M4QX")).toContain("K7M 4QX");
});
