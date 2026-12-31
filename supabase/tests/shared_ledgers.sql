-- Who can read and write shared ledgers. Run with `bun run test:rls`.
-- Asha owns the ledger, Bina is a member, Chad was removed, Dev is a stranger.

begin;

create schema tests;
grant usage on schema tests to anon, authenticated, supabase_auth_admin;

create function tests.id(name text) returns uuid language sql immutable as $$
  select md5(name)::uuid
$$;

-- Signs in as a person; null signs out.
create function tests.login(name text) returns void language plpgsql as $$
begin
  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims',
    case when name is null then '' else json_build_object('sub', tests.id(name))::text end, true);
  perform set_config('role', case when name is null then 'anon' else 'authenticated' end, true);
end $$;

create function tests.admin() returns void language sql as $$
  select set_config('role', 'none', true)
$$;

-- The statement touches (or returns) exactly this many rows.
create function tests.rows(label text, expected int, statement text) returns void
language plpgsql as $$
declare n int;
begin
  execute statement;
  get diagnostics n = row_count;
  if n <> expected then
    raise exception 'FAILED: % (expected % rows, got %)', label, expected, n;
  end if;
  raise notice 'ok: %', label;
end $$;

-- The statement fails with this SQLSTATE: 42501 = refused by a grant or policy.
create function tests.refused(label text, statement text, state text default '42501')
returns void language plpgsql as $$
begin
  begin
    execute statement;
  exception when others then
    if sqlstate <> state then
      raise exception 'FAILED: % (expected %, got % %)', label, state, sqlstate, sqlerrm;
    end if;
    raise notice 'ok: %', label;
    return;
  end;
  raise exception 'FAILED: % (it was allowed)', label;
end $$;

-- Sign-up, as Supabase Auth does it
set local role supabase_auth_admin;
insert into auth.users (id, raw_user_meta_data) values
  (tests.id('asha'), '{"full_name": " Asha "}'),
  (tests.id('bina'), '{"name": "Bina"}'),
  (tests.id('chad'), '{"full_name": ""}'),
  (tests.id('dev'), null);
select tests.admin();
select tests.rows('sign-up names people', 2,
  $$select 1 from public.users where name in ('Asha', 'Bina')$$);
select tests.rows('sign-up without a name still works', 2,
  $$select 1 from public.users where name = 'Member'$$);

-- Creating a ledger
select tests.login('asha');
select tests.rows('owner creates a ledger by upsert, as sync does', 1, $$
  insert into public.ledgers (id, name, owner_id) values (tests.id('goa'), 'Goa', tests.id('asha'))
  on conflict (id) do update set name = excluded.name returning id$$);
select tests.rows('creating one makes you its owner member', 1,
  $$select 1 from public.ledger_members where user_id = tests.id('asha') and role = 'owner'$$);
select tests.refused('no ledger in someone else''s name', $$
  insert into public.ledgers (id, name, owner_id) values (tests.id('x'), 'X', tests.id('bina'))$$);
select tests.refused('the Personal ledger is never uploaded', $$
  insert into public.ledgers (id, name, owner_id, is_personal)
  values (tests.id('x'), 'X', tests.id('asha'), true)$$, '23514');
select tests.refused('nobody adds members directly', $$
  insert into public.ledger_members (ledger_id, user_id, role)
  values (tests.id('goa'), tests.id('bina'), 'member')$$);

-- Members join (an invite does this later)
select tests.admin();
insert into public.ledger_members (ledger_id, user_id, role) values
  (tests.id('goa'), tests.id('bina'), 'member'),
  (tests.id('goa'), tests.id('chad'), 'member');

-- The owner's data
select tests.login('asha');
select tests.rows('owner adds a cycle', 1, $$
  insert into public.cycles (id, ledger_id, start_date, end_date)
  values (tests.id('cycle'), tests.id('goa'), '2026-12-01', '2026-12-31')$$);
select tests.rows('owner adds a category', 1, $$
  insert into public.categories (id, ledger_id, name, icon, color)
  values (tests.id('food'), tests.id('goa'), 'Food', 'cutlery', 'orange')$$);
select tests.rows('owner adds an expense', 1, $$
  insert into public.expenses (id, ledger_id, amount_paise, date, category_id, payment_method, created_by)
  values (tests.id('e-asha'), tests.id('goa'), 100, '2026-12-02', tests.id('food'), 'upi', tests.id('asha'))$$);
select tests.rows('owner changes a switch', 1,
  $$update public.ledgers set tracks_income = false where id = tests.id('goa')$$);
select tests.refused('a ledger never changes owner',
  $$update public.ledgers set owner_id = tests.id('bina') where id = tests.id('goa')$$);

select tests.login('chad');
select tests.rows('Chad adds an expense before leaving', 1, $$
  insert into public.expenses (id, ledger_id, amount_paise, date, category_id, payment_method, created_by)
  values (tests.id('e-chad'), tests.id('goa'), 100, '2026-12-02', tests.id('food'), 'cash', tests.id('chad'))$$);

-- A member
select tests.login('bina');
select tests.rows('member reads the ledger', 1, 'select 1 from public.ledgers');
select tests.rows('member reads the members', 3, 'select 1 from public.ledger_members');
select tests.rows('member reads the names, not strangers''', 3, 'select 1 from public.users');
select tests.rows('member reads cycles', 1, 'select 1 from public.cycles');
select tests.rows('member reads everyone''s expenses', 2, 'select 1 from public.expenses');
select tests.rows('member adds an expense', 1, $$
  insert into public.expenses (id, ledger_id, amount_paise, date, category_id, payment_method, created_by)
  values (tests.id('e-bina'), tests.id('goa'), 200, '2026-12-03', tests.id('food'), 'upi', tests.id('bina'))$$);
select tests.rows('member adds an income', 1, $$
  insert into public.incomes (id, ledger_id, amount_paise, date, created_by)
  values (tests.id('i-bina'), tests.id('goa'), 500, '2026-12-03', tests.id('bina'))$$);
select tests.rows('member adds a category', 1, $$
  insert into public.categories (id, ledger_id, name, icon, color)
  values (tests.id('chai'), tests.id('goa'), 'Chai', 'cup', 'amber')$$);
select tests.rows('member edits their expense', 1,
  $$update public.expenses set amount_paise = 300 where id = tests.id('e-bina')$$);
select tests.rows('member soft-deletes their income', 1,
  $$update public.incomes set deleted_at = now() where id = tests.id('i-bina')$$);
select tests.refused('no expense in someone else''s name', $$
  insert into public.expenses (id, ledger_id, amount_paise, date, category_id, payment_method, created_by)
  values (tests.id('x'), tests.id('goa'), 1, '2026-12-03', tests.id('food'), 'upi', tests.id('asha'))$$);
select tests.refused('no income in someone else''s name', $$
  insert into public.incomes (id, ledger_id, amount_paise, date, created_by)
  values (tests.id('x'), tests.id('goa'), 1, '2026-12-03', tests.id('asha'))$$);
select tests.rows('member can''t edit another''s expense', 0,
  $$update public.expenses set amount_paise = 1 where id = tests.id('e-asha')$$);
select tests.refused('nor overwrite it with an upsert', $$
  insert into public.expenses (id, ledger_id, amount_paise, date, category_id, payment_method, created_by)
  values (tests.id('e-asha'), tests.id('goa'), 1, '2026-12-03', tests.id('food'), 'upi', tests.id('bina'))
  on conflict (id) do update set amount_paise = excluded.amount_paise$$);
select tests.refused('an expense never changes author',
  $$update public.expenses set created_by = tests.id('asha') where id = tests.id('e-bina')$$);
select tests.refused('an expense never changes ledger',
  $$update public.expenses set ledger_id = tests.id('x') where id = tests.id('e-bina')$$);
select tests.refused('nothing is hard-deleted',
  $$delete from public.expenses where id = tests.id('e-bina')$$);
select tests.rows('member can''t change the ledger', 0,
  $$update public.ledgers set name = 'Mine' where id = tests.id('goa')$$);
select tests.rows('member can''t change cycles', 0,
  $$update public.cycles set end_date = '2027-01-31'$$);
select tests.refused('member can''t add cycles', $$
  insert into public.cycles (id, ledger_id, start_date) values (tests.id('x'), tests.id('goa'), '2027-01-01')$$);
select tests.rows('member can''t change categories', 0,
  $$update public.categories set name = 'Mine'$$);
select tests.rows('member can''t remove members', 0,
  $$update public.ledger_members set deleted_at = now() where user_id = tests.id('chad')$$);
select tests.rows('member can''t rename others', 0,
  $$update public.users set name = 'Mine' where id = tests.id('asha')$$);
select tests.rows('member renames themselves', 1,
  $$update public.users set name = 'Bina R' where id = tests.id('bina')$$);

-- The owner's limits
select tests.login('asha');
select tests.rows('owner can''t edit a member''s expense', 0,
  $$update public.expenses set amount_paise = 1 where id = tests.id('e-bina')$$);
select tests.rows('nor delete it', 0,
  $$update public.expenses set deleted_at = now() where id = tests.id('e-bina')$$);
select tests.rows('nor a member''s income', 0,
  $$update public.incomes set deleted_at = now() where id = tests.id('i-bina')$$);
select tests.rows('owner renames a category a member added', 1,
  $$update public.categories set name = 'Tea' where id = tests.id('chai')$$);
select tests.rows('owner can''t remove themselves', 0,
  $$update public.ledger_members set deleted_at = now() where user_id = tests.id('asha')$$);
select tests.rows('owner removes a member', 1,
  $$update public.ledger_members set deleted_at = now() where user_id = tests.id('chad')$$);
select tests.refused('and can''t bring them back without an invite',
  $$update public.ledger_members set deleted_at = null where user_id = tests.id('chad')$$);
select tests.rows('a removed member''s name stays readable', 1,
  $$select 1 from public.users where id = tests.id('chad')$$);

-- Removed, a stranger, signed out
select tests.login('chad');
select tests.rows('removed: no ledger', 0, 'select 1 from public.ledgers');
select tests.rows('removed: no expenses, own ones included', 0, 'select 1 from public.expenses');
select tests.rows('removed: can''t change own expenses', 0,
  'update public.expenses set amount_paise = 1');
select tests.rows('removed: sees the removal', 1,
  'select 1 from public.ledger_members where deleted_at is not null');
select tests.refused('removed: can''t add expenses', $$
  insert into public.expenses (id, ledger_id, amount_paise, date, category_id, payment_method, created_by)
  values (tests.id('x'), tests.id('goa'), 1, '2026-12-03', tests.id('food'), 'upi', tests.id('chad'))$$);

select tests.login('dev');
select tests.rows('stranger: only themselves', 1, 'select 1 from public.users');
select tests.rows('stranger: no ledgers', 0, 'select 1 from public.ledgers');
select tests.rows('stranger: no members', 0, 'select 1 from public.ledger_members');
select tests.rows('stranger: no cycles', 0, 'select 1 from public.cycles');
select tests.rows('stranger: no categories', 0, 'select 1 from public.categories');
select tests.rows('stranger: no incomes', 0, 'select 1 from public.incomes');
select tests.rows('stranger: no expenses', 0, 'select 1 from public.expenses');
select tests.refused('stranger: can''t add categories', $$
  insert into public.categories (id, ledger_id, name, icon, color)
  values (tests.id('x'), tests.id('goa'), 'X', 'cup', 'amber')$$);
select tests.rows('stranger creates a ledger', 1, $$
  insert into public.ledgers (id, name, owner_id) values (tests.id('dev-l'), 'D', tests.id('dev'))$$);
select tests.refused('an expense can''t use another ledger''s category', $$
  insert into public.expenses (id, ledger_id, amount_paise, date, category_id, payment_method, created_by)
  values (tests.id('x'), tests.id('dev-l'), 1, '2026-12-03', tests.id('food'), 'upi', tests.id('dev'))$$, '23503');

select tests.login(null);
select tests.refused('signed out: no ledgers', 'select 1 from public.ledgers');
select tests.refused('signed out: no expenses', 'select 1 from public.expenses');
select tests.refused('signed out: no users', 'select 1 from public.users');
select tests.refused('signed out: no helper functions', 'select private.member_ledger_ids()');

-- synced_at is the server's
select tests.login('bina');
update public.expenses set updated_at = '2020-01-01' where id = tests.id('e-bina');
select tests.rows('an old offline edit still gets a new synced_at', 1,
  $$select 1 from public.expenses where updated_at = '2020-01-01' and synced_at >= now()$$);

-- Sync: pushing a phone's outbox and pulling a ledger
select tests.admin();
create function tests.push(kind text, data jsonb) returns text language sql as $$
  select public.push_changes(jsonb_build_array(jsonb_build_object('table', kind, 'row', data)))
    -> 0 ->> 'status'
$$;
create function tests.entry(name text, author text, paise int, at timestamptz, extra jsonb default '{}')
returns jsonb language sql as $$
  select jsonb_build_object('id', tests.id(name), 'ledger_id', tests.id('goa'),
    'amount_paise', paise, 'date', '2026-12-05', 'category_id', tests.id('food'),
    'payment_method', 'upi', 'note', null, 'created_by', tests.id(author),
    'created_at', at, 'updated_at', at, 'deleted_at', null) || extra
$$;
create function tests.cycle(name text, start date, at timestamptz, extra jsonb default '{}')
returns jsonb language sql as $$
  select jsonb_build_object('id', tests.id(name), 'ledger_id', tests.id('goa'),
    'start_date', start, 'end_date', start + 30, 'budget_paise', null,
    'created_at', at, 'updated_at', at, 'deleted_at', null) || extra
$$;
create function tests.gives(label text, expected text, got text) returns void
language plpgsql as $$
begin
  if got is distinct from expected then
    raise exception 'FAILED: % (expected %, got %)', label, expected, got;
  end if;
  raise notice 'ok: %', label;
end $$;

select tests.login('bina');
select tests.gives('push adds an expense', 'ok',
  tests.push('expenses', tests.entry('p1', 'bina', 100, '2026-12-05 10:00Z')));
select tests.gives('push updates it', 'ok',
  tests.push('expenses', tests.entry('p1', 'bina', 200, '2026-12-05 11:00Z')));
select tests.gives('an older version is taken as done', 'ok',
  tests.push('expenses', tests.entry('p1', 'bina', 50, '2026-12-05 10:30Z')));
select tests.rows('and changes nothing', 1,
  $$select 1 from public.expenses where id = tests.id('p1') and amount_paise = 200$$);
select tests.gives('push soft-deletes', 'ok', tests.push('expenses',
  tests.entry('p1', 'bina', 200, '2026-12-05 12:00Z', '{"deleted_at": "2026-12-05T12:00:00Z"}')));
select tests.gives('push adds an income', 'ok',
  tests.push('incomes', tests.entry('p2', 'bina', 100, '2026-12-05 10:00Z')));
select tests.gives('push refuses another member''s expense', 'refused',
  tests.push('expenses', tests.entry('e-asha', 'asha', 1, now() + interval '1 day')));
select tests.gives('and gives the server''s version back', '100', public.push_changes(
  jsonb_build_array(jsonb_build_object('table', 'expenses',
    'row', tests.entry('e-asha', 'asha', 1, now() + interval '1 day')))
  ) -> 0 -> 'row' ->> 'amount_paise');
select tests.gives('push refuses a member''s cycle', 'refused',
  tests.push('cycles', tests.cycle('m-cycle', '2027-01-01', now())));
select tests.gives('push refuses a member renaming the ledger', 'refused',
  tests.push('ledgers', (select to_jsonb(l) || jsonb_build_object('name', 'Mine',
    'updated_at', now() + interval '1 day') from public.ledgers l where id = tests.id('goa'))));
select tests.gives('push refuses a member removing members', 'refused',
  tests.push('ledger_members', jsonb_build_object('ledger_id', tests.id('goa'),
    'user_id', tests.id('asha'), 'updated_at', now() + interval '1 day', 'deleted_at', now())));
select tests.gives('one bad row doesn''t stop the rest', 'invalid,ok', (
  select string_agg(r ->> 'status', ',' order by n) from jsonb_array_elements(public.push_changes(
    jsonb_build_array(
      jsonb_build_object('table', 'expenses', 'row', tests.entry('p3', 'bina', -1, now())),
      jsonb_build_object('table', 'expenses', 'row', tests.entry('p4', 'bina', 1, now()))
    ))) with ordinality as x(r, n)));
select tests.gives('an unknown table is invalid', 'invalid', tests.push('users', '{}'));

select tests.login('asha');
select tests.gives('push adds the owner''s cycle', 'ok',
  tests.push('cycles', tests.cycle('jan', '2027-01-01', now())));
select tests.gives('her other phone''s cycle for the same dates gives way', 'replaced',
  tests.push('cycles', tests.cycle('jan-2', '2027-01-01', now())));
select tests.gives('to the one already there', tests.id('jan')::text, public.push_changes(
  jsonb_build_array(jsonb_build_object('table', 'cycles',
    'row', tests.cycle('jan-2', '2027-01-01', now())))) -> 0 -> 'row' ->> 'id');
select tests.gives('push creates a ledger', 'ok', tests.push('ledgers', jsonb_build_object(
  'id', tests.id('trip'), 'name', 'Trip', 'owner_id', tests.id('asha'), 'is_personal', false,
  'uses_cycles', false, 'tracks_income', false, 'tracks_budget', true, 'icon', 'plane',
  'color', 'teal', 'cycle_start_day', 1, 'currency', 'INR', 'created_at', now(),
  'updated_at', now(), 'deleted_at', null)));

select tests.login('bina');
select tests.gives('pull gives a member the whole ledger', 'Goa,3,3,2,2,5', (
  select concat_ws(',', p -> 'ledger' ->> 'name', jsonb_array_length(p -> 'members'),
    jsonb_array_length(p -> 'users'), jsonb_array_length(p -> 'cycles'),
    jsonb_array_length(p -> 'categories'), jsonb_array_length(p -> 'expenses'))
  from public.pull_ledger(tests.id('goa')) p));
select tests.gives('page by page, nothing missed or repeated', '7,7', (
  with recursive pages as (
    select public.pull_ledger(tests.id('goa'), null, 2) as p, 1 as n
    union all
    select public.pull_ledger(tests.id('goa'), (p ->> 'cursor')::timestamptz, 2), n + 1
    from pages where (p ->> 'more')::boolean and n < 20
  )
  select count(*) || ',' || count(distinct e ->> 'id')
  from pages, jsonb_array_elements((p -> 'expenses') || (p -> 'incomes')) e));
select tests.gives('nothing new: no entries, categories or cycles', '0,0,0,0,false', (
  select concat_ws(',', jsonb_array_length(p -> 'expenses'), jsonb_array_length(p -> 'incomes'),
    jsonb_array_length(p -> 'categories'), jsonb_array_length(p -> 'cycles'), p ->> 'more')
  from public.pull_ledger(tests.id('goa'), clock_timestamp()) p));

select tests.login('chad');
select tests.gives('removed: pull shows only the removal', 't,1,0', (
  select concat_ws(',', p -> 'ledger' = 'null'::jsonb, jsonb_array_length(p -> 'members'),
    jsonb_array_length(p -> 'expenses'))
  from public.pull_ledger(tests.id('goa')) p));
select tests.login('dev');
select tests.gives('stranger: pull gives nothing', 't,0,0', (
  select concat_ws(',', p -> 'ledger' = 'null'::jsonb, jsonb_array_length(p -> 'members'),
    jsonb_array_length(p -> 'expenses'))
  from public.pull_ledger(tests.id('goa')) p));
select tests.login(null);
select tests.refused('signed out: can''t push', $$select public.push_changes('[]')$$);
select tests.refused('signed out: can''t pull', $$select public.pull_ledger(tests.id('goa'))$$);

-- The owner's Plus lapses
select tests.admin();
create or replace function private.has_plus(user_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select user_id <> tests.id('asha')
$$;
select tests.login('bina');
select tests.rows('lapsed: members still read', 5, 'select 1 from public.expenses');
select tests.gives('lapsed: a pushed entry is locked, not refused', 'locked',
  tests.push('expenses', tests.entry('p5', 'bina', 1, now())));
select tests.rows('lapsed: members can''t edit', 0,
  $$update public.expenses set amount_paise = 1 where id = tests.id('e-bina')$$);
select tests.refused('lapsed: members can''t add', $$
  insert into public.incomes (id, ledger_id, amount_paise, date, created_by)
  values (tests.id('x'), tests.id('goa'), 1, '2026-12-03', tests.id('bina'))$$);
select tests.login('asha');
select tests.rows('lapsed: owner can''t change the ledger', 0,
  $$update public.ledgers set name = 'New'$$);
select tests.refused('lapsed: owner can''t create one', $$
  insert into public.ledgers (id, name, owner_id) values (tests.id('x'), 'X', tests.id('asha'))$$);
select tests.rows('lapsed: owner can still remove a member', 1,
  $$update public.ledger_members set deleted_at = now() where user_id = tests.id('bina')$$);

-- Deleting an account. Dev owns a ledger with Farah in it; Esha only ever signed in.
select tests.admin();
insert into auth.users (id) values (tests.id('esha')), (tests.id('farah'));
insert into public.ledger_members (ledger_id, user_id, role)
  values (tests.id('dev-l'), tests.id('farah'), 'member');

select tests.login(null);
select tests.refused('signed out: can''t delete an account', 'select public.delete_account()');

select tests.login('esha');
select public.delete_account();
select tests.admin();
select tests.rows('deleting an unused account leaves nothing', 0, $$
  select id from public.users where id = tests.id('esha')
  union all select id from auth.users where id = tests.id('esha')$$);

select tests.login('bina');
select public.delete_account();
select tests.admin();
select tests.rows('a deleted member can''t sign in again', 0,
  $$select 1 from auth.users where id = tests.id('bina')$$);
select tests.login('asha');
select tests.rows('their entries stay in other people''s ledgers', 1,
  $$select 1 from public.expenses where id = tests.id('e-bina') and deleted_at is null$$);
select tests.rows('with their name', 1,
  $$select 1 from public.users where name = 'Bina R' and deleted_at is not null$$);
select tests.rows('and the ledger isn''t touched', 1,
  $$select 1 from public.ledgers where id = tests.id('goa') and deleted_at is null$$);

select tests.login('dev');
select public.delete_account();
select tests.login('farah');
select tests.rows('a deleted owner''s ledger is deleted for its members', 1,
  $$select 1 from public.ledgers where id = tests.id('dev-l') and deleted_at is not null$$);
select tests.rows('who can still read that the owner left', 1, $$
  select 1 from public.ledger_members
  where user_id = tests.id('dev') and deleted_at is not null$$);

-- Setup that must not drift
select tests.admin();
select tests.rows('every public table has RLS', 0, $$
  select 1 from pg_class
  where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity$$);
select tests.rows('Realtime publishes the six synced tables', 6, $$
  select 1 from pg_publication_tables where pubname = 'supabase_realtime'
    and tablename in ('ledgers', 'ledger_members', 'cycles', 'categories', 'incomes', 'expenses')$$);

rollback;
