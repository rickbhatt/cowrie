@AGENTS.md

# Cowrie

An offline-first Expo app for tracking personal expenses against income, with optional shared
ledgers.
Design canvas: https://claude.ai/artifact/CkJovxiQHzqKhRmBxZ2bSB (boards under `project/`,
tokens on `Components.dc.html`; blue sticky notes = motion, orange note = extra entry points).
Match layout, spacing, radii, colours, typography and copy closely. Never guess a design: if
the canvas can't be opened, ask for screenshots or exported HTML.

## Product rules (these win over the canvas; flag any conflict to the user)

- Not a budget app. **Expenses** are the main data, **income** is the baseline for analysis,
  **budget** is a soft ceiling that only warns.
- **Ledgers:** every entry belongs to one ledger. A trip or an event is just a ledger, not a
  separate entity.
  - Each ledger has three switches, controlled by its owner: **Cycles**, **Income** and
    **Budget**. Turning one off hides its data and never deletes it.
  - **Income off:** no income UI, no income-based metrics and no "Add income" prompt.
    **Budget off:** no budget UI.
  - Each ledger has its own chain of cycles. Only the owner changes its cycle dates and
    switches.
  - The **Personal ledger** is marked by `ledgers.is_personal`: set at seed, never changed.
    Never identify it by name or member count. One per user, never shared, never deleted.
    Renaming it and changing its switches are allowed.
  - Never roll a ledger's total into Personal. Users add any such expense to Personal
    themselves.
- **Shared ledgers:**
  - Members add entries, and edit or delete **only their own**. The owner can't edit or
    delete other people's entries either.
  - Sharing needs **Cowrie Plus** on the owner. Members join free; the limit is the owner + 5.
  - When the owner's Plus lapses, the shared ledger is read-only for everyone and nothing is
    deleted.
  - Everything the app did before shared ledgers stays free.
- With Cycles on, money is tracked in **cycles**: date ranges with both ends included (e.g.
  14 Nov – 13 Dec). The rules below apply to ledgers with Cycles on, except where they say
  otherwise.
  Never assume the income is a salary: no "salary day" in code or copy. (Decided 2026-11-21.)
  - **First cycle:** the user picks its start and end dates on first launch (the
    `first-cycle` screen, shown while no cycle exists). The start can be in the past; the
    end is today or later.
  - **Each new cycle repeats the range of the cycle before it**, edited or not, and starts
    the day after it ends:
    - A range of exactly one calendar month repeats as a calendar month: 14 Nov – 13 Dec,
      then 14 Dec – 13 Jan. A start on the 29th–31st clamps to the month's last day in
      shorter months and comes back afterwards (31 Jan – 27 Feb, 28 Feb – 30 Mar,
      31 Mar – 29 Apr). The ledger's `cycle_start_day` keeps that day of the month; it is
      set automatically from the ranges and never shown or edited as a setting.
    - Any other range repeats with the same number of days: a 50-day cycle is followed by
      a 50-day cycle.
  - **Changing a cycle = moving the current cycle's end date** (trim or extend). The new
    range carries on: the next cycle repeats it, until the user changes an end again. The
    earliest allowed end is yesterday, so today always has a cycle. There's no separate
    "Start new cycle today" action.
  - **Ending a cycle early** (end moved to yesterday, e.g. income came early): the new cycle
    starts today and repeats the range the cycle had **before** it was ended early, not the
    shortened one. Ending 14 Nov – 13 Dec on 20 Nov gives 21 Nov – 20 Dec (monthly, now
    from the 21st); a 45-day cycle gives a new 45-day cycle from today.
  - **Finished cycles are locked:** once a cycle's end date is before today, its dates never
    change. Its income, budget and expenses stay editable.
  - No bridge cycles and no gaps: every cycle starts the day after the previous one ends.
  - Cycles are stored as rows, created on demand. Entries belong to a cycle by **date**,
    never by foreign key. (Cycles on or off.)
- With **Cycles off**, a ledger has one period: a start date and an optional end date. It never
  rolls over.
  - It closes on its own on the end date; there's no "close" action.
  - The end date stays editable after it has passed, and moving it past today reopens the
    ledger. This is the one exception to "finished cycles are locked".
  - Turning Cycles off makes the current cycle the last one. Turning Cycles on repeats from
    the period's range. A period with no end date is split into calendar months from its start
    date.
- Income entries are plain credits with no type; a cycle's income is their sum. With
  Income on and no income yet, income-based metrics show an "Add income" prompt. Never divide
  by zero.
- **Projection** = (spent so far ÷ days elapsed) × days in cycle. Current cycle only, from
  day 4. Before that: "Not enough data yet". With Cycles off, the period counts as the cycle,
  and there's a projection only when it has an end date.
- With Income on, the running cycle's summary label is "Left so far" and a finished cycle's is
  "Saved".
- Currency is INR with Indian grouping (₹1,25,000). Store all money as **integer paise**.
- Payment methods: UPI, Cash, Card, Bank.
- Every input uses the **system keyboard** (`decimal-pad` for amounts). Never build a custom
  keypad. Sheets sit on top of the keyboard with their action row pinned directly above it.
- Adding an expense is one tap on the **centre "+" in the tab bar**, from any tab. No long-press
  menu on it (income is added from the Income screen). No floating action buttons.
- Offline-first: the app works fully without an account. Only shared ledgers use the backend and
  sync; the Personal ledger and goals stay on the device (+ Drive backup).
- **Goals belong to the user, never to a ledger**, and are never shared (shared ledgers share
  income and spending only). Only the user's **Personal ledger** (`is_personal`) fills goals
  automatically: each finished Personal cycle's savings count in full toward every open goal
  (no splitting). Money from any other ledger goes in by hand. One pinned goal per user.
  With Cycles or Income off on Personal, goals stop filling automatically: savings already
  counted stay, and cycles that finish while it's off never count, even once it's back on.
  Goals stay visible, and manual deposits and Take out still work.

## Phase 2 readiness (schema now, no features)

- UUID primary keys, never auto-increment.
- Every row has `created_at`, `updated_at`, `deleted_at` (soft delete); entries also have
  `created_by` and `ledger_id`. Goals and goal entries are the exception: no `ledger_id`,
  they belong to their `created_by` user.
- Seed one local user and one "Personal" ledger on first launch.
- Screens never touch SQL or drizzle. They call the data layer (`addExpense()`,
  `getCycleSummary()`, hooks), so sync can be added behind it later.
- On Home, keep the left side of the header free for a future ledger switcher.

```
users(id, name, ...timestamps)
ledgers(id, name, owner_id, is_personal, uses_cycles, tracks_income, tracks_budget, icon, color,
        cycle_start_day, currency, ...timestamps)
ledger_members(ledger_id, user_id, role, joined_at)
cycles(id, ledger_id, start_date, end_date, budget_paise, ...timestamps)  -- end_date null: open-ended (Cycles off)
incomes(id, ledger_id, amount_paise, date, note, created_by, ...timestamps)
expenses(id, ledger_id, amount_paise, date, category_id, payment_method, note, created_by, ...timestamps)
categories(id, ledger_id, name, icon, color, sort_order, is_hidden, ...timestamps)
settings(key, value)
sync_ledgers(ledger_id, cursor)  -- shared ledgers this phone syncs; device-local
sync_outbox(table_name, ledger_id, row_id, changed_at)  -- filled by SQLite triggers; device-local
```

## Stack

Expo SDK 58, TypeScript strict, Expo Router · expo-sqlite + Drizzle ORM (drizzle-kit
migrations) · Zustand for UI state only (data is derived from the DB through hooks) ·
react-native-reanimated, react-native-gesture-handler, expo-haptics · expo-navigation-bar
(transparent Android nav bar, button style from the theme) · @gorhom/bottom-sheet +
react-native-keyboard-controller · react-native-svg or victory-native for charts · expo-file-system,
@react-native-google-signin/google-signin, expo-notifications (Google Drive backup and
restore) · expo-clipboard (copy an invite code) · expo-sensors (shake for help) · expo-in-app-updates (Google Play in-app updates) · expo-store-review (Google Play in-app
review) · Manrope (TTFs in
`assets/fonts`, embedded by the expo-font config plugin) · NativeWind v5, react-native-reusables, pressto · Jest (jest-expo)
+ @testing-library/react-native.

Shared ledgers and Cowrie Plus (decided 2026-12-05):

- **Backend:** Supabase (`@supabase/supabase-js`): Postgres + RLS, Auth, Realtime, Edge
  Functions. Free plan, `*.supabase.co` directly, no custom domain for now. The server URL
  lives in OTA-updatable config so that, only if `*.supabase.co` gets blocked in India, the
  app can be switched to a Cloudflare Worker on `*.workers.dev`. Only shared ledgers sync; the Personal ledger and
  goals stay on the device (+ Drive backup). Realtime is only a "pull now" signal.
- **Payments:** Google Play Billing through RevenueCat (`react-native-purchases`, no
  `react-native-purchases-ui`: the paywall is our own UI). App user id = Supabase user id.
  The backend enforces Plus from an `entitlements` table filled by a RevenueCat webhook.
  No Razorpay or other payment providers.

Don't add packages outside this list without asking. Install with `bunx expo install`.

## Folder layout

- `src/app/`: Expo Router routes only (no tests, no shared code).
- `src/components/`: shared UI; `src/components/ui/` holds react-native-reusables components
  and the app's UI kit.
- `src/theme/`: colour tokens, type scale, spacing, radii, theme provider.
- `src/domain/`: pure TypeScript (money, dates, cycle engine, analytics). No React, no DB.
  Fully unit-tested.
- `src/db/`: drizzle client, models, queries, mutations, migrations, seed (see below).
- `src/data/`: the data layer screens use: repository functions and React hooks built on
  `src/db`. Screens import data only from `@/data`.
- `src/stores/`: Zustand stores for UI state (selected cycle, sheet visibility, theme override).
- `src/lib/`: small helpers (`cn`, haptics).
- `src/types.ts`: every exported type in the app (see Conventions).

## Instructions for ui components

- For bottomsheets use @gorhom/bottom-sheet
- For buttons use pressto from [pressto github](https://github.com/enzomanuelmangano/pressto.git)
- For styling use nativewind v5
- For ui components except for the button use react-native-reusables
- For icons always use `DynamicIcon` from `@/components/dynamic-icon` (`@expo/vector-icons` families, e.g. `<DynamicIcon family="Ionicons" name="add" className="size-4" />`). Don't add lucide-react-native or other icon packages. When adding a react-native-reusables component, replace its lucide `Icon` usages with `DynamicIcon`; it reads `TextClassContext`, so it inherits the parent's text colour like reusables' `Icon` did.
- Light and dark themes come from shared tokens. No hard-coded colours in screens.
- Restyling a component from the canvas changes only its look. If the canvas or a design
  prompt conflicts with how the code works (timings, actions, buttons, flows, or features
  already dropped, e.g. an Undo button or countdown on the expense-deleted snackbar), stop
  and ask before making any change.

## Instruction for SQLite

- The models will go inside db/models folder
- Create models in their respective ```.models.ts``` file but export all the models from a ```schema.ts``` file
- Queries and mutations fill have their respective ```db/queries/.queries.ts``` and ```db/mutations/.mutations.ts``` fileds respectively.
- After changing models, run `bun run db:generate` and commit the new files in `src/db/migrations`.
- A migration that recreates a synced table (`ledgers`, `ledger_members`, `categories`, `cycles`,
  `incomes`, `expenses`) drops its `sync_*` triggers: add them back (see `0009_sync_triggers.sql`).

## Conventions

- **Types live in `src/types.ts`.** Any type or interface used outside the file that needs it
  goes there, under the section for the module it describes, and is imported with
  `import type { … } from "@/types"`. Don't export types from other modules or re-export them
  from barrels. Types private to one file (a component's form shape) may stay in that file.
  It's a `.ts`, not a `.d.ts`: Expo's `skipLibCheck` would hide errors in a `.d.ts`. Types
  built from runtime values (`typeof cycles.$inferSelect`) use `import type` of that value.

- Tests sit next to the code as `*.test.ts(x)`. Every date, cycle, money and analytics function
  gets unit tests.
- Before calling a task done: `bun run typecheck`, `bun run lint`, `bun run test` all pass.
- One focused commit per task: `feat(T07): ui kit`.
- Progress lives in Code Deck (project Cowrie, milestone MVP, tasks T01–T25), not in repo
  files. `TASKS.md` (gitignored) is the reference for each task's scope.
