import { COLORS } from "@/theme/colors";

import { ADD_EXPENSE_PATH, isAddExpenseLink } from "./deep-links";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const shortcutsPlugin = require("../../plugins/with-android-shortcuts");

describe("Android shortcut plugin", () => {
  it("opens the link the app handles", () => {
    expect(shortcutsPlugin.LINK_PATH).toBe(ADD_EXPENSE_PATH);
  });

  it("draws its icon in the theme's primary colours", () => {
    for (const scheme of ["light", "dark"] as const) {
      expect(shortcutsPlugin.ICON_COLORS[scheme]).toEqual({
        fill: COLORS[scheme].primary,
        glyph: COLORS[scheme].primaryForeground,
      });
    }
  });
});

describe("isAddExpenseLink", () => {
  it.each([
    "wallettrace://add-expense",
    "wallettrace:///add-expense",
    "wallettrace://add-expense/",
    "wallettrace://add-expense?source=shortcut",
    "exp+wallettrace://add-expense",
    "/add-expense",
    "add-expense",
  ])("accepts %s", (link) => {
    expect(isAddExpenseLink(link)).toBe(true);
  });

  it.each([
    "wallettrace://",
    "/",
    "wallettrace://add-income",
    "wallettrace://add-expense/extra",
    "/settings/add-expense",
    "https://example.com/add-expense-now",
  ])("rejects %s", (link) => {
    expect(isAddExpenseLink(link)).toBe(false);
  });
});
