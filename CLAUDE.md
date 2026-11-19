@AGENTS.md

# WalletTrace

An offline-first, single-user Expo app for tracking personal expenses against income.
Design canvas: https://claude.ai/artifact/CkJovxiQHzqKhRmBxZ2bSB (boards under `project/`,
tokens on `Components.dc.html`; blue sticky notes = motion, orange note = extra entry points).
Match layout, spacing, radii, colours, typography and copy closely. Never guess a design: if
the canvas can't be opened, ask for screenshots or exported HTML.

## Product rules (these win over the canvas; flag any conflict to the user)

- Not a budget app. **Expenses** are the main data, **income** is the baseline for analysis,
  **budget** is a soft ceiling that only warns.
- Money is tracked in **cycles** from the **cycle start day** to the day before the next one
  (e.g. 25 Oct – 24 Nov). Never assume the income is a salary: say "cycle start day", not
  "salary day", in code and copy.
  - A cycle start day of 29–31 clamps to the month's last day.
  - "Start new cycle today" makes a cycle start today, with no cut-off. If the current cycle
    already has income before today (income came early), it ends yesterday and a new cycle
    starts today. If it has none (income came late), the previous cycle extends to
    yesterday and the current cycle starts today. Later cycles keep the cycle start day.
  - Changing the cycle start day moves the running cycle's end to the day before the new
    start date closest to when the next cycle was due (never before today). No bridge
    cycles; finished cycles change only through a late "Start new cycle today".
  - Cycles are stored as rows. Entries belong to a cycle by **date**, never by foreign key.
- Income entries are plain credits with no type; a cycle's income is their sum. With no
  income, income-based metrics show an "Add income" prompt and never divide by zero.
- **Projection** = (spent so far ÷ days elapsed) × days in cycle. Current cycle only, from
  day 4. Before that: "Not enough data yet".
- Running cycle summary label: "Left so far". Finished cycles: "Saved".
- Currency is INR with Indian grouping (₹1,25,000). Store all money as **integer paise**.
- Payment methods: UPI, Cash, Card, Bank.
- Every input uses the **system keyboard** (`decimal-pad` for amounts). Never build a custom
  keypad. Sheets sit on top of the keyboard with their action row pinned directly above it.
- Adding an expense is one tap on the **centre "+" in the tab bar**, from any tab. Long-press
  shows Add expense / Add income. No floating action buttons.
- Offline-first, single user. **No backend in Phase 1.**

## Phase 2 readiness (schema now, no features)

- UUID primary keys, never auto-increment.
- Every row has `created_at`, `updated_at`, `deleted_at` (soft delete); entries also have
  `created_by` and `ledger_id`.
- Seed one local user and one "Personal" ledger on first launch.
- Screens never touch SQL or drizzle. They call the data layer (`addExpense()`,
  `getCycleSummary()`, hooks), so sync can be added behind it later.
- On Home, keep the left side of the header free for a future ledger switcher.

```
users(id, name, ...timestamps)
ledgers(id, name, owner_id, cycle_start_day, currency, ...timestamps)
ledger_members(ledger_id, user_id, role, joined_at)
cycles(id, ledger_id, start_date, end_date, budget_paise, ...timestamps)
incomes(id, ledger_id, amount_paise, date, note, created_by, ...timestamps)
expenses(id, ledger_id, amount_paise, date, category_id, payment_method, note, created_by, ...timestamps)
categories(id, ledger_id, name, icon, color, sort_order, is_hidden, ...timestamps)
settings(key, value)
```

## Stack

Expo SDK 58, TypeScript strict, Expo Router · expo-sqlite + Drizzle ORM (drizzle-kit
migrations) · Zustand for UI state only (data is derived from the DB through hooks) ·
react-native-reanimated, react-native-gesture-handler, expo-haptics · expo-navigation-bar
(transparent Android nav bar, button style from the theme) · @gorhom/bottom-sheet +
react-native-keyboard-controller · react-native-svg or victory-native for charts · Manrope (TTFs in
`assets/fonts`, embedded by the expo-font config plugin) · NativeWind v5, react-native-reusables, pressto · Jest (jest-expo)
+ @testing-library/react-native.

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

## Instructions for ui components

- For bottomsheets use @gorhom/bottom-sheet
- For buttons use pressto from [pressto github](https://github.com/enzomanuelmangano/pressto.git)
- For styling use nativewind v5
- For ui components except for the button use react-native-reusables
- For icons always use `DynamicIcon` from `@/components/dynamic-icon` (`@expo/vector-icons` families, e.g. `<DynamicIcon family="Ionicons" name="add" className="size-4" />`). Don't add lucide-react-native or other icon packages. When adding a react-native-reusables component, replace its lucide `Icon` usages with `DynamicIcon`; it reads `TextClassContext`, so it inherits the parent's text colour like reusables' `Icon` did.
- Light and dark themes come from shared tokens. No hard-coded colours in screens.

## Instruction for SQLite

- The models will go inside db/models folder
- Create models in their respective ```.models.ts``` file but export all the models from a ```schema.ts``` file
- Queries and mutations fill have their respective ```db/queries/.queries.ts``` and ```db/mutations/.mutations.ts``` fileds respectively.
- After changing models, run `bun run db:generate` and commit the new files in `src/db/migrations`.

## Conventions

- Tests sit next to the code as `*.test.ts(x)`. Every date, cycle, money and analytics function
  gets unit tests.
- Before calling a task done: `bun run typecheck`, `bun run lint`, `bun run test` all pass.
- One focused commit per task: `feat(T07): ui kit`.
- Progress lives in Code Deck (project WalletTrace, milestone MVP, tasks T01–T25), not in repo
  files. `TASKS.md` (gitignored) is the reference for each task's scope.
