/*
 * What the help sheet says on each screen. Plain data: when a screen's buttons or flows
 * change, change its topics here.
 */
import type { HelpScreen, HelpScreenId } from "@/types";

/** Every screen with help, in the order Help & tips lists them. */
export const HELP_SCREENS: Record<HelpScreenId, HelpScreen> = {
  home: {
    title: "Home",
    topics: [
      {
        title: "Add an expense",
        body: "Tap the + in the middle of the tab bar. It works from any tab.",
      },
      {
        title: "Cycles",
        body: "Your money is tracked in cycles, a range of dates that includes both ends. Tap the dates at the top to look at another cycle.",
      },
      {
        title: "Switch ledger",
        body: "With more than one ledger, the one you're looking at shows at the top left. Tap it to switch: every tab follows, and new expenses go to it. The chip at the top of the add sheet sends one entry to another ledger.",
      },
      {
        title: "Income, Spent, Left so far",
        body: "Left so far is income minus spending. Once a cycle is over it reads Saved. Tap Income to see or add this cycle's income.",
      },
      {
        title: "Spent of income",
        body: "The share of this cycle's income you've spent. The marker on the bar shows how much of the cycle has gone.",
      },
      {
        title: "Budget",
        body: "Tap the budget line to set or change it. A budget only warns you; it never stops you adding expenses. From day 4 it also shows where your spending is heading.",
      },
      {
        title: "Recent expenses and categories",
        body: "Tap a recent expense to see, edit or delete it. See all opens the full list.",
      },
      {
        title: "Pinned goal",
        body: "A goal you've chosen to show on Home appears here. Tap it to open it.",
      },
    ],
  },
  expenses: {
    title: "Expenses",
    topics: [
      {
        title: "See, edit or delete",
        body: "Tap an expense to open its details, with Edit and Delete at the top.",
      },
      {
        title: "Delete several at once",
        body: "Press and hold an expense, tap the others you want, then tap Delete.",
      },
      {
        title: "Search and filter",
        body: "Search looks through notes and categories. The chips underneath filter by category, payment method and amount.",
      },
      {
        title: "Another cycle",
        body: "Tap the dates at the top to see an earlier cycle's expenses.",
      },
      {
        title: "Move to another category",
        body: "Open an expense and tap the switch on its Category row. You can move just that one or every expense in the category.",
      },
    ],
  },
  insights: {
    title: "Insights",
    topics: [
      {
        title: "The summary",
        body: "Income, spending, what's left (or saved) and your savings rate, each compared with the cycle before.",
      },
      {
        title: "Daily spending and projection",
        body: "One bar per day, with a dashed line at your daily average. From day 4, the projection takes what you spend a day and carries it to the end of the cycle.",
      },
      {
        title: "By category",
        body: "Switch between share of spending and share of income. Tap a category to see it across cycles.",
      },
      {
        title: "Past cycles",
        body: "The chart compares your recent cycles. All cycles opens the full history.",
      },
      {
        title: "Income-based numbers",
        body: "Anything measured against income needs this cycle's income. Add it to fill them in.",
      },
    ],
  },
  manage: {
    title: "Manage",
    topics: [
      {
        title: "Ledgers",
        body: "Separate books for a trip, a flat or an event. Add one or change what each one tracks.",
      },
      {
        title: "Cycle",
        body: "See this cycle's dates, change when it ends and look at past cycles.",
      },
      {
        title: "Income & budget",
        body: "This cycle's income and budget, and the budget new cycles start with.",
      },
      {
        title: "Goals",
        body: "Things you're saving towards, and how far along each one is.",
      },
      {
        title: "Categories",
        body: "Add, edit, hide, reorder or delete your categories.",
      },
      {
        title: "Export",
        body: "Save any cycle as a PDF: its income, spending analysis and every transaction.",
      },
      {
        title: "Settings",
        body: "The gear at the top opens app settings, including backup.",
      },
    ],
  },
  settings: {
    title: "Settings",
    topics: [
      {
        title: "Account",
        body: "Optional. Sign in with Google to share ledgers and back up. Signing out keeps your Personal ledger and goals on this phone.",
      },
      {
        title: "Backup & restore",
        body: "Keep a copy of your data on Google Drive and bring it back on a new phone.",
      },
      {
        title: "Cycle-end summary",
        body: "A notification with what each cycle saved towards your goals. Turn it on or off here.",
      },
      {
        title: "Help & tips",
        body: "Help for every screen. You can also shake your phone on a screen to see its help; turn that off with Shake for help.",
      },
      {
        title: "About",
        body: "The version of Cowrie you're using. Your data is stored on this device.",
      },
    ],
  },
  income: {
    title: "Income",
    topics: [
      {
        title: "Add income",
        body: "Tap Add income at the bottom. A cycle's income is everything you add to it, with a note to say what each one is.",
      },
      {
        title: "Edit or delete",
        body: "Tap the ⋯ at the end of an entry.",
      },
      {
        title: "Another cycle",
        body: "Tap the dates at the top. Income can still be added to a finished cycle.",
      },
    ],
  },
  category: {
    title: "A category",
    topics: [
      {
        title: "This category",
        body: "What you spent on it in the cycle picked on Insights, as a share of spending and of income, with the change from the cycle before.",
      },
      {
        title: "Over time",
        body: "The bars show up to six cycles, ending with this one.",
      },
      {
        title: "Editing these expenses",
        body: "This list is for looking. Edit or delete expenses on the Expenses tab.",
      },
    ],
  },
  cycles: {
    title: "Cycle history",
    topics: [
      {
        title: "Totals",
        body: "Your savings rate and total saved across finished cycles that have income.",
      },
      {
        title: "Each cycle",
        body: "What was saved, spent and earned, newest first. Tap a cycle to open its insights.",
      },
    ],
  },
  goals: {
    title: "Goals",
    topics: [
      {
        title: "Add a goal",
        body: "Tap + at the top. A target date is optional.",
      },
      {
        title: "How goals fill up",
        body: "When a cycle in your Personal ledger ends, what you saved counts in full toward every open goal. It isn't split between them.",
      },
      {
        title: "Reorder",
        body: "Press and hold a goal, then drag it.",
      },
      {
        title: "Achieved goals",
        body: "They move to the Achieved tab. Press and hold one there to select and delete several.",
      },
    ],
  },
  goal: {
    title: "A goal",
    topics: [
      {
        title: "Add money or take out",
        body: "Use + Add money and − Take out in History for money outside your cycle savings.",
      },
      {
        title: "Change a cycle's amount",
        body: "Tap a finished cycle in History to change what counts for this goal only.",
      },
      {
        title: "Show on Home",
        body: "Pins this goal to Home. One goal can be pinned at a time.",
      },
      {
        title: "Edit or delete",
        body: "Tap the pencil at the top.",
      },
      {
        title: "Reaching the target",
        body: "Mark as achieved closes the goal. Reopen it if you want to change it again.",
      },
    ],
  },
  ledgers: {
    title: "Ledgers",
    topics: [
      {
        title: "What a ledger is",
        body: "A separate book of expenses, for a trip, a flat or an event. Every expense belongs to one ledger, and totals are never mixed.",
      },
      {
        title: "Add or edit",
        body: "Tap + to make a new ledger, or tap one to change it.",
      },
      {
        title: "Active",
        body: "The ledger the tabs are showing, and the one the + in the tab bar adds to, unless it has ended.",
      },
      {
        title: "Personal",
        body: "Your own ledger. It stays on this phone, is never shared, and is the only one that fills your goals.",
      },
      {
        title: "Shared ledgers",
        body: "Open a ledger you own and tap Invite people. Up to 5 people can join, and everyone sees the same entries.",
      },
      {
        title: "Join with a code",
        body: "Got a code from someone? Tap Join with a code and type it, or open the link they sent you.",
      },
    ],
  },
  ledger: {
    title: "A ledger",
    topics: [
      {
        title: "Cycles",
        body: "On, the ledger repeats a range of dates. Off, it has one period with a start and an optional end, like a trip.",
      },
      {
        title: "Income and Budget",
        body: "Turn off what the ledger doesn't need. Turning something off hides it; nothing is deleted.",
      },
      {
        title: "The end date",
        body: "Without cycles, the ledger ends on its own after that day. Move the end to today or later to open it again, or tap ✕ for no end.",
      },
      {
        title: "Invite people",
        body: "Send the link or the code; it works for 7 days. You need to be signed in with Google, and so do the people who join.",
      },
      {
        title: "Members",
        body: "Everyone can add expenses, and edit or delete only their own. The owner can remove someone with −; what they added stays.",
      },
      {
        title: "Delete or leave",
        body: "The owner's bin deletes the ledger for everyone in it. A member can leave instead; what they added stays for the others. Personal can't be deleted.",
      },
    ],
  },
  join: {
    title: "Join a ledger",
    topics: [
      {
        title: "The code",
        body: "Six letters and numbers from the ledger's owner. It works for 7 days, and opening their link fills it in for you.",
      },
      {
        title: "What others see",
        body: "Your name and the entries you add to this ledger. Your Personal ledger and goals stay on this phone.",
      },
      {
        title: "Leaving later",
        body: "Open the ledger in Manage › Ledgers and tap Leave. What you added stays for the others.",
      },
    ],
  },
  cycleSettings: {
    title: "Cycle",
    topics: [
      {
        title: "How cycles repeat",
        body: "Each new cycle starts the day after the last one and repeats its range: a calendar month stays a month, any other length keeps the same number of days.",
      },
      {
        title: "Change the end date",
        body: "Move this cycle's end to make it shorter or longer. Later cycles repeat the new range.",
      },
      {
        title: "End a cycle early",
        body: "Set the end to yesterday, for example when your income arrives early. A new cycle starts today with the range from before.",
      },
      {
        title: "Finished cycles",
        body: "Their dates can't change. You can still edit their income, budget and expenses.",
      },
    ],
  },
  incomeBudget: {
    title: "Income & budget",
    topics: [
      {
        title: "This cycle",
        body: "Tap Income to see or add what came in, and Budget to set or change the limit.",
      },
      {
        title: "Default budget",
        body: "The budget new cycles start with. Changing it leaves existing cycles as they are.",
      },
      {
        title: "A budget only warns",
        body: "It never blocks an expense. Insights always measure spending against income.",
      },
    ],
  },
  categories: {
    title: "Categories",
    topics: [
      {
        title: "Add or edit",
        body: "Tap + to add one, or tap a category to change its name, icon and colour.",
      },
      {
        title: "Reorder",
        body: "Drag a category by its grip.",
      },
      {
        title: "Hide or delete",
        body: "Both are in the category's edit sheet. Deleting a category never deletes its expenses.",
      },
    ],
  },
  backup: {
    title: "Backup & restore",
    topics: [
      {
        title: "Sign in with Google",
        body: "Optional. Cowrie works the same without it. Your account is in Settings › Account.",
      },
      {
        title: "Back up",
        body: "Back up now saves a copy straight away. Daily auto backup does it about once a day, even when Cowrie is closed (and when you open it, if one is due).",
      },
      {
        title: "Restore",
        body: "Brings your backup onto this phone, keeping what's already here.",
      },
      {
        title: "Where it's kept",
        body: "In a private folder on your Google Drive that only Cowrie can open.",
      },
    ],
  },
  export: {
    title: "Export",
    topics: [
      {
        title: "Pick a cycle",
        body: "Tap the cycle to export another one. Any cycle that has started can be exported. The tabs keep showing the cycle you had picked there.",
      },
      {
        title: "What's in the PDF",
        body: "Income, budget and spending at the top, charts of where the money went, then every expense and income in the cycle, oldest first.",
      },
      {
        title: "Download",
        body: "Saves the PDF in your phone's Download folder. On Android 9 and older, you pick the folder.",
      },
      {
        title: "Share",
        body: "Sends the PDF to another app, like WhatsApp, Gmail or Drive.",
      },
      {
        title: "Made on this phone",
        body: "The PDF is made right here. Nothing is uploaded unless you share it.",
      },
    ],
  },
};
