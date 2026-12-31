import {
  formatInviteCode,
  inviteLink,
  inviteMessage,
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

it("keeps the code out of what the page's server sees", () => {
  expect(new URL(inviteLink("K7M4QX")).hash).toBe("#K7M4QX");
  expect(inviteMessage("Goa trip", "K7M4QX")).toContain(inviteLink("K7M4QX"));
  expect(inviteMessage("Goa trip", "K7M4QX")).toContain("K7M 4QX");
});
