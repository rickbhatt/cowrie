-- Shared ledgers: the tables that sync, who can read and write them, and Realtime.
--
-- Mirrors the SQLite models in src/db/models, for shared ledgers only. The Personal ledger,
-- goals and settings never leave the phone. Differences from SQLite:
--   * users.id is the Supabase Auth user id.
--   * ledgers has no goal_pauses (Personal only), and is_personal can only be false.
--   * every table has synced_at, stamped by the server on each write. Phones pull rows by it:
--     updated_at is the phone's clock, and an entry made offline arrives with an old one.
--
-- Rows are only ever soft-deleted (deleted_at): nobody signed in can DELETE. Realtime sends
-- hard deletes to everyone, whatever the policies say.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- Tables ---------------------------------------------------------------------------------

-- No foreign key to auth.users: a deleted account's name stays on the entries it added to
-- other people's ledgers.
create table public.users (
  id uuid primary key,
  name text not null check (char_length(name) between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  synced_at timestamptz not null default now()
);

create table public.ledgers (
  id uuid primary key,
  name text not null check (char_length(name) between 1 and 100),
  owner_id uuid not null references public.users (id),
  is_personal boolean not null default false,
  uses_cycles boolean not null default true,
  tracks_income boolean not null default true,
  tracks_budget boolean not null default true,
  icon text not null default 'user' check (char_length(icon) <= 40),
  color text not null default 'indigo' check (char_length(color) <= 40),
  cycle_start_day smallint not null default 1 check (cycle_start_day between 1 and 31),
  currency text not null default 'INR' check (char_length(currency) = 3),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  synced_at timestamptz not null default now(),
  constraint ledgers_never_personal check (not is_personal)
);
create index ledgers_owner_idx on public.ledgers (owner_id);

create table public.ledger_members (
  ledger_id uuid not null references public.ledgers (id),
  user_id uuid not null references public.users (id),
  role text not null check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  synced_at timestamptz not null default now(),
  primary key (ledger_id, user_id)
);
create index ledger_members_user_idx on public.ledger_members (user_id);
create unique index ledger_members_one_owner_idx on public.ledger_members (ledger_id)
  where role = 'owner';

create table public.cycles (
  id uuid primary key,
  ledger_id uuid not null references public.ledgers (id),
  start_date date not null,
  end_date date,
  budget_paise bigint check (budget_paise > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  synced_at timestamptz not null default now(),
  constraint cycles_dates_order check (end_date >= start_date)
);
create unique index cycles_ledger_start_idx on public.cycles (ledger_id, start_date)
  where deleted_at is null;
create index cycles_pull_idx on public.cycles (ledger_id, synced_at);

create table public.categories (
  id uuid primary key,
  ledger_id uuid not null references public.ledgers (id),
  name text not null check (char_length(name) between 1 and 100),
  icon text not null check (char_length(icon) <= 40),
  color text not null check (char_length(color) <= 40),
  sort_order integer not null default 0,
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  synced_at timestamptz not null default now(),
  -- Target of the expenses foreign key, which keeps an expense's category in its ledger.
  unique (id, ledger_id)
);
create index categories_pull_idx on public.categories (ledger_id, synced_at);

create table public.incomes (
  id uuid primary key,
  ledger_id uuid not null references public.ledgers (id),
  amount_paise bigint not null check (amount_paise > 0),
  date date not null,
  note text check (char_length(note) <= 500),
  created_by uuid not null references public.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  synced_at timestamptz not null default now()
);
create index incomes_pull_idx on public.incomes (ledger_id, synced_at);
create index incomes_created_by_idx on public.incomes (created_by);

create table public.expenses (
  id uuid primary key,
  ledger_id uuid not null references public.ledgers (id),
  amount_paise bigint not null check (amount_paise > 0),
  date date not null,
  category_id uuid not null,
  payment_method text not null check (payment_method in ('upi', 'cash', 'card', 'bank')),
  note text check (char_length(note) <= 500),
  created_by uuid not null references public.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  synced_at timestamptz not null default now(),
  foreign key (category_id, ledger_id) references public.categories (id, ledger_id)
);
create index expenses_pull_idx on public.expenses (ledger_id, synced_at);
create index expenses_category_idx on public.expenses (category_id, ledger_id);
create index expenses_created_by_idx on public.expenses (created_by);

-- Triggers -------------------------------------------------------------------------------

create function private.stamp_synced_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.synced_at := clock_timestamp();
  return new;
end $$;

create trigger stamp_synced_at before insert or update on public.users
  for each row execute function private.stamp_synced_at();
create trigger stamp_synced_at before insert or update on public.ledgers
  for each row execute function private.stamp_synced_at();
create trigger stamp_synced_at before insert or update on public.ledger_members
  for each row execute function private.stamp_synced_at();
create trigger stamp_synced_at before insert or update on public.cycles
  for each row execute function private.stamp_synced_at();
create trigger stamp_synced_at before insert or update on public.categories
  for each row execute function private.stamp_synced_at();
create trigger stamp_synced_at before insert or update on public.incomes
  for each row execute function private.stamp_synced_at();
create trigger stamp_synced_at before insert or update on public.expenses
  for each row execute function private.stamp_synced_at();

-- Signing up creates the person's row. The name comes from Google when it gives one.
create function private.add_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.users (id, name)
  values (
    new.id,
    coalesce(
      nullif(left(trim(new.raw_user_meta_data ->> 'full_name'), 100), ''),
      nullif(left(trim(new.raw_user_meta_data ->> 'name'), 100), ''),
      'Member'
    )
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger add_user after insert on auth.users
  for each row execute function private.add_user();

-- Phones can't insert members. A new ledger's owner is added here, others by an invite.
create function private.add_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.ledger_members (ledger_id, user_id, role)
  values (new.id, new.owner_id, 'owner');
  return new;
end $$;

create trigger add_owner after insert on public.ledgers
  for each row execute function private.add_owner();

-- Who can do what ------------------------------------------------------------------------
-- These run as their owner, past RLS, so policies can use them without looping. They live in
-- `private`, which the API doesn't expose.

-- Whether a user has Cowrie Plus. Everything that needs Plus asks this and nothing else.
-- Stub: Cowrie Plus replaces the body with a check of the entitlements table.
create function private.has_plus(user_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select true
$$;

-- Ledgers the caller is in, deleted ones too: that's how their phone learns of the deletion.
create function private.member_ledger_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.ledger_id
  from public.ledger_members m
  where m.user_id = (select auth.uid()) and m.deleted_at is null
$$;

-- Ledgers the caller can add entries to: a member, not deleted, and the owner has Plus.
create function private.writable_ledger_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select l.id
  from public.ledger_members m
  join public.ledgers l on l.id = m.ledger_id
  where m.user_id = (select auth.uid())
    and m.deleted_at is null
    and l.deleted_at is null
    and private.has_plus(l.owner_id)
$$;

-- The writable ledgers the caller owns.
create function private.managed_ledger_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select l.id
  from public.ledgers l
  where l.owner_id = (select auth.uid())
    and l.deleted_at is null
    and private.has_plus(l.owner_id)
$$;

-- Everyone who is or was in the caller's ledgers: people who left still have entries there.
create function private.known_user_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.user_id
  from public.ledger_members m
  where m.ledger_id in (select private.member_ledger_ids())
$$;

revoke execute on all functions in schema private from public;
grant execute on function
  private.has_plus(uuid),
  private.member_ledger_ids(),
  private.writable_ledger_ids(),
  private.managed_ledger_ids(),
  private.known_user_ids()
to authenticated;

-- Grants: signed out, nothing. Signed in, no DELETE, and UPDATE only on columns that may
-- change. So an entry can't change ledger: a move is a soft delete there and a new row here,
-- otherwise the old ledger's other members would never hear that it left.

revoke all on
  public.users, public.ledgers, public.ledger_members, public.cycles,
  public.categories, public.incomes, public.expenses
from anon, authenticated;

grant select on
  public.users, public.ledgers, public.ledger_members, public.cycles,
  public.categories, public.incomes, public.expenses
to authenticated;

grant insert on
  public.ledgers, public.cycles, public.categories, public.incomes, public.expenses
to authenticated;

grant update (name, updated_at) on public.users to authenticated;
grant update (
  name, uses_cycles, tracks_income, tracks_budget, icon, color, cycle_start_day,
  updated_at, deleted_at
) on public.ledgers to authenticated;
grant update (updated_at, deleted_at) on public.ledger_members to authenticated;
grant update (start_date, end_date, budget_paise, updated_at, deleted_at)
  on public.cycles to authenticated;
grant update (name, icon, color, sort_order, is_hidden, updated_at, deleted_at)
  on public.categories to authenticated;
grant update (amount_paise, date, note, updated_at, deleted_at)
  on public.incomes to authenticated;
grant update (amount_paise, date, category_id, payment_method, note, updated_at, deleted_at)
  on public.expenses to authenticated;

-- Edge Functions.
grant select, insert, update, delete on
  public.users, public.ledgers, public.ledger_members, public.cycles,
  public.categories, public.incomes, public.expenses
to service_role;

alter table public.users enable row level security;
alter table public.ledgers enable row level security;
alter table public.ledger_members enable row level security;
alter table public.cycles enable row level security;
alter table public.categories enable row level security;
alter table public.incomes enable row level security;
alter table public.expenses enable row level security;

-- People
create policy "read yourself and people in your ledgers" on public.users
  for select to authenticated
  using (id = (select auth.uid()) or id in (select private.known_user_ids()));
create policy "rename yourself" on public.users
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Ledgers. The owner is checked by column too: a new ledger's member row doesn't exist yet
-- when an upsert or RETURNING reads it back.
create policy "members read their ledgers" on public.ledgers
  for select to authenticated
  using (owner_id = (select auth.uid()) or id in (select private.member_ledger_ids()));
create policy "Plus users create ledgers" on public.ledgers
  for insert to authenticated
  with check (
    owner_id = (select auth.uid()) and (select private.has_plus((select auth.uid())))
  );
create policy "owners change their ledgers" on public.ledgers
  for update to authenticated
  using (
    owner_id = (select auth.uid()) and (select private.has_plus((select auth.uid())))
  )
  with check (
    owner_id = (select auth.uid()) and (select private.has_plus((select auth.uid())))
  );

-- Members. Your own row stays readable after you're removed, so your phone finds out.
create policy "read members of your ledgers" on public.ledger_members
  for select to authenticated
  using (
    user_id = (select auth.uid()) or ledger_id in (select private.member_ledger_ids())
  );
-- Only ever a removal, never the owner's row, and without Plus too: it's about access, not
-- about writing to the ledger. Coming back takes a new invite.
create policy "owners remove members" on public.ledger_members
  for update to authenticated
  using (
    role = 'member'
    and exists (
      select 1 from public.ledgers l
      where l.id = ledger_id and l.owner_id = (select auth.uid())
    )
  )
  with check (role = 'member' and deleted_at is not null);

-- Cycles: the owner's
create policy "members read cycles" on public.cycles
  for select to authenticated
  using (ledger_id in (select private.member_ledger_ids()));
create policy "owners add cycles" on public.cycles
  for insert to authenticated
  with check (ledger_id in (select private.managed_ledger_ids()));
create policy "owners change cycles" on public.cycles
  for update to authenticated
  using (ledger_id in (select private.managed_ledger_ids()))
  with check (ledger_id in (select private.managed_ledger_ids()));

-- Categories: any member adds one (New category in the Add expense sheet), only the owner
-- renames, reorders, hides or deletes them.
create policy "members read categories" on public.categories
  for select to authenticated
  using (ledger_id in (select private.member_ledger_ids()));
create policy "members add categories" on public.categories
  for insert to authenticated
  with check (ledger_id in (select private.writable_ledger_ids()));
create policy "owners change categories" on public.categories
  for update to authenticated
  using (ledger_id in (select private.managed_ledger_ids()))
  with check (ledger_id in (select private.managed_ledger_ids()));

-- Entries: members add them, and change or delete only their own (the owner too)
create policy "members read incomes" on public.incomes
  for select to authenticated
  using (ledger_id in (select private.member_ledger_ids()));
create policy "members add their incomes" on public.incomes
  for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and ledger_id in (select private.writable_ledger_ids())
  );
create policy "members change their incomes" on public.incomes
  for update to authenticated
  using (
    created_by = (select auth.uid())
    and ledger_id in (select private.writable_ledger_ids())
  )
  with check (
    created_by = (select auth.uid())
    and ledger_id in (select private.writable_ledger_ids())
  );

create policy "members read expenses" on public.expenses
  for select to authenticated
  using (ledger_id in (select private.member_ledger_ids()));
create policy "members add their expenses" on public.expenses
  for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and ledger_id in (select private.writable_ledger_ids())
  );
create policy "members change their expenses" on public.expenses
  for update to authenticated
  using (
    created_by = (select auth.uid())
    and ledger_id in (select private.writable_ledger_ids())
  )
  with check (
    created_by = (select auth.uid())
    and ledger_id in (select private.writable_ledger_ids())
  );

-- Realtime -------------------------------------------------------------------------------
-- The select policies above also decide who gets each event.

alter publication supabase_realtime add table
  public.ledgers, public.ledger_members, public.cycles,
  public.categories, public.incomes, public.expenses;
