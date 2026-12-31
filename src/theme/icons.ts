import type { DynamicIconProps } from "@/types";

type IconGlyph = Pick<DynamicIconProps, "family" | "name">;

/**
 * The app's line icons (rounded, outlined, like the canvas's 1.8-stroke set), by role, so
 * screens say `<DynamicIcon {...ICONS.close} />` instead of picking a family and glyph each time.
 * Category glyphs live in `category-icons.ts`.
 */
export const ICONS = {
  about: { family: "Ionicons", name: "information-circle-outline" },
  account: { family: "Ionicons", name: "person-circle-outline" },
  add: { family: "Ionicons", name: "add" },
  alert: { family: "Ionicons", name: "alert-circle-outline" },
  appearance: { family: "Ionicons", name: "contrast-outline" },
  back: { family: "Ionicons", name: "chevron-back" },
  backup: { family: "Ionicons", name: "archive-outline" },
  /** Heavier stroke than Ionicons' outline, so it reads as ink, not grey. */
  calendar: {
    family: "MaterialCommunityIcons",
    name: "calendar-blank-outline",
  },
  categories: { family: "Ionicons", name: "pricetags-outline" },
  check: { family: "Ionicons", name: "checkmark" },
  /** The Save button's confirm tick: heavier than `check`, so it reads dark on yellow. */
  checkBold: { family: "MaterialCommunityIcons", name: "check-bold" },
  /** Budget warnings (approaching, over). */
  warning: { family: "Ionicons", name: "warning-outline" },
  cloud: { family: "Ionicons", name: "cloud-outline" },
  cloudDone: { family: "Ionicons", name: "cloud-done-outline" },
  cloudOff: { family: "Ionicons", name: "cloud-offline-outline" },
  cloudUpload: { family: "Ionicons", name: "cloud-upload-outline" },
  chevronDown: { family: "Ionicons", name: "chevron-down" },
  chevronRight: { family: "Ionicons", name: "chevron-forward" },
  close: { family: "Ionicons", name: "close" },
  /** Copy an invite code; heavier stroke, to match the label. */
  copy: { family: "MaterialCommunityIcons", name: "content-copy" },
  cycle: { family: "Ionicons", name: "sync-outline" },
  delete: { family: "Ionicons", name: "trash-outline" },
  edit: { family: "Ionicons", name: "pencil-outline" },
  /** Six-dot grip on rows that drag to reorder. */
  drag: { family: "MaterialIcons", name: "drag-indicator" },
  expenses: { family: "Ionicons", name: "receipt-outline" },
  /** Manage › Export (a cycle as a PDF). */
  export: { family: "Ionicons", name: "document-text-outline" },
  /** Export's Download button; heavier stroke than Ionicons' outline, to match the label. */
  download: { family: "MaterialCommunityIcons", name: "tray-arrow-down" },
  /** Export's Share button; heavier stroke than Ionicons' outline, to match the label. */
  share: { family: "MaterialCommunityIcons", name: "export-variant" },
  /** Manage › Goals. */
  goals: { family: "Ionicons", name: "flag-outline" },
  help: { family: "Ionicons", name: "help-circle-outline" },
  history: { family: "Ionicons", name: "time-outline" },
  home: { family: "Ionicons", name: "home-outline" },
  income: { family: "Ionicons", name: "wallet-outline" },
  /** Heavier stroke than Ionicons' outline, so it reads as ink, not grey. */
  info: { family: "MaterialCommunityIcons", name: "information-outline" },
  /** Manage › Ledgers. */
  ledgers: { family: "Ionicons", name: "people-outline" },
  /** Personal stays on this phone (Edit ledger). */
  lock: { family: "Ionicons", name: "lock-closed-outline" },
  /** Move an expense (or a category's expenses) to another category. */
  move: { family: "Ionicons", name: "swap-horizontal" },
  more: { family: "Ionicons", name: "ellipsis-horizontal" },
  insights: { family: "Ionicons", name: "bar-chart-outline" },
  /** The Manage tab: four rounded squares. */
  manage: { family: "Ionicons", name: "grid-outline" },
  note: { family: "Ionicons", name: "pencil-outline" },
  notifications: { family: "Ionicons", name: "notifications-outline" },
  /** A goal pinned to Home. */
  pin: { family: "Ionicons", name: "pin" },
  receipt: { family: "Ionicons", name: "receipt-outline" },
  /** Take money out of a goal; the pair of `add`. */
  remove: { family: "Ionicons", name: "remove" },
  refresh: { family: "Ionicons", name: "refresh-outline" },
  restore: { family: "Ionicons", name: "download-outline" },
  search: { family: "Ionicons", name: "search-outline" },
  settings: { family: "Ionicons", name: "settings-outline" },
  /** Settings → Feedback. */
  feedback: { family: "Ionicons", name: "chatbubble-ellipses-outline" },
  /** The Feedback screen's email field. */
  mail: { family: "Ionicons", name: "mail-outline" },
  /** Settings → Shake for help. */
  shake: { family: "MaterialCommunityIcons", name: "vibrate" },
  /** Settings › Account › Sign out, and leaving a ledger. */
  signOut: { family: "Ionicons", name: "log-out-outline" },
  shield: { family: "Ionicons", name: "shield-checkmark-outline" },
} as const satisfies Record<string, IconGlyph>;
