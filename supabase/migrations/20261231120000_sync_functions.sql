-- Sync of shared ledgers: push_changes takes a phone's outbox, pull_ledger gives it what
-- changed. Both run as the caller, so the policies and grants of the tables decide everything.

-- Applies rows made or changed on a phone, in the order given (parents first). For a row on
-- both sides the newer updated_at wins. `changes` is [{"table": "expenses", "row": {…}}, …],
-- each row whole, with the tables' own column names.
--
-- Returns one {"status", "row"} per change, in order. One bad row never holds back the others:
--   ok        saved, or the server already has the same or a newer version
--   refused   not the caller's to make. `row` is the server's version, null if it has none
--   replaced  a cycle starting that day is already there: `row` is that one
--   locked    the owner's Plus has lapsed; it may be taken later
--   invalid   breaks a rule of the table; `message` says which
create function public.push_changes(changes jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  change jsonb;
  kind text;
  data jsonb;
  ledger uuid;
  current_row jsonb;
  results jsonb := '[]';
begin
  if jsonb_array_length(changes) > 500 then
    raise exception 'Too many changes at once' using errcode = '22023';
  end if;

  for change in select value from jsonb_array_elements(changes) loop
    kind := change ->> 'table';
    data := change -> 'row';
    current_row := null;
    begin
      ledger := (data ->> case when kind = 'ledgers' then 'id' else 'ledger_id' end)::uuid;
      case kind
        when 'ledgers' then
          insert into public.ledgers as t (
            id, name, owner_id, is_personal, uses_cycles, tracks_income, tracks_budget, icon,
            color, cycle_start_day, currency, created_at, updated_at, deleted_at
          )
          select
            n.id, n.name, n.owner_id, n.is_personal, n.uses_cycles, n.tracks_income,
            n.tracks_budget, n.icon, n.color, n.cycle_start_day, n.currency, n.created_at,
            n.updated_at, n.deleted_at
          from jsonb_populate_record(null::public.ledgers, data) n
          on conflict (id) do update set
            name = excluded.name, uses_cycles = excluded.uses_cycles,
            tracks_income = excluded.tracks_income, tracks_budget = excluded.tracks_budget,
            icon = excluded.icon, color = excluded.color,
            cycle_start_day = excluded.cycle_start_day, updated_at = excluded.updated_at,
            deleted_at = excluded.deleted_at
          where excluded.updated_at > t.updated_at;

        -- Only ever a removal: phones can't add members.
        when 'ledger_members' then
          update public.ledger_members t
          set updated_at = n.updated_at, deleted_at = n.deleted_at
          from jsonb_populate_record(null::public.ledger_members, data) n
          where t.ledger_id = n.ledger_id and t.user_id = n.user_id
            and n.updated_at > t.updated_at;
          if not found and not exists (
            select 1 from public.ledger_members t
            where t.ledger_id = ledger and t.user_id = (data ->> 'user_id')::uuid
              and t.updated_at >= (data ->> 'updated_at')::timestamptz
          ) then
            raise insufficient_privilege;
          end if;

        when 'categories' then
          insert into public.categories as t (
            id, ledger_id, name, icon, color, sort_order, is_hidden, created_at, updated_at,
            deleted_at
          )
          select
            n.id, n.ledger_id, n.name, n.icon, n.color, n.sort_order, n.is_hidden,
            n.created_at, n.updated_at, n.deleted_at
          from jsonb_populate_record(null::public.categories, data) n
          on conflict (id) do update set
            name = excluded.name, icon = excluded.icon, color = excluded.color,
            sort_order = excluded.sort_order, is_hidden = excluded.is_hidden,
            updated_at = excluded.updated_at, deleted_at = excluded.deleted_at
          where excluded.updated_at > t.updated_at;

        when 'cycles' then
          insert into public.cycles as t (
            id, ledger_id, start_date, end_date, budget_paise, created_at, updated_at,
            deleted_at
          )
          select
            n.id, n.ledger_id, n.start_date, n.end_date, n.budget_paise, n.created_at,
            n.updated_at, n.deleted_at
          from jsonb_populate_record(null::public.cycles, data) n
          on conflict (id) do update set
            start_date = excluded.start_date, end_date = excluded.end_date,
            budget_paise = excluded.budget_paise, updated_at = excluded.updated_at,
            deleted_at = excluded.deleted_at
          where excluded.updated_at > t.updated_at;

        when 'incomes' then
          insert into public.incomes as t (
            id, ledger_id, amount_paise, date, note, created_by, created_at, updated_at,
            deleted_at
          )
          select
            n.id, n.ledger_id, n.amount_paise, n.date, n.note, n.created_by, n.created_at,
            n.updated_at, n.deleted_at
          from jsonb_populate_record(null::public.incomes, data) n
          on conflict (id) do update set
            amount_paise = excluded.amount_paise, date = excluded.date, note = excluded.note,
            updated_at = excluded.updated_at, deleted_at = excluded.deleted_at
          where excluded.updated_at > t.updated_at;

        when 'expenses' then
          insert into public.expenses as t (
            id, ledger_id, amount_paise, date, category_id, payment_method, note, created_by,
            created_at, updated_at, deleted_at
          )
          select
            n.id, n.ledger_id, n.amount_paise, n.date, n.category_id, n.payment_method, n.note,
            n.created_by, n.created_at, n.updated_at, n.deleted_at
          from jsonb_populate_record(null::public.expenses, data) n
          on conflict (id) do update set
            amount_paise = excluded.amount_paise, date = excluded.date,
            category_id = excluded.category_id, payment_method = excluded.payment_method,
            note = excluded.note, updated_at = excluded.updated_at,
            deleted_at = excluded.deleted_at
          where excluded.updated_at > t.updated_at;

        else
          raise exception 'Unknown table %', kind using errcode = '22023';
      end case;
      results := results || jsonb_build_object('status', 'ok');

    exception
      when insufficient_privilege then
        if exists (
          select 1 from public.ledgers l
          where l.id = ledger and l.deleted_at is null and not private.has_plus(l.owner_id)
        ) then
          results := results || jsonb_build_object('status', 'locked');
          continue;
        end if;
        if kind = 'ledger_members' then
          select to_jsonb(t) into current_row from public.ledger_members t
          where t.ledger_id = ledger and t.user_id = (data ->> 'user_id')::uuid;
        else
          execute format('select to_jsonb(t) from public.%I t where t.id = $1', kind)
            into current_row using (data ->> 'id')::uuid;
        end if;
        results := results || jsonb_build_object('status', 'refused', 'row', current_row);

      when unique_violation then
        select to_jsonb(t) into current_row from public.cycles t
        where kind = 'cycles' and t.ledger_id = ledger and t.deleted_at is null
          and t.start_date = (data ->> 'start_date')::date;
        results := results || case
          when current_row is null
            then jsonb_build_object('status', 'invalid', 'message', sqlerrm)
          else jsonb_build_object('status', 'replaced', 'row', current_row)
        end;

      when integrity_constraint_violation or data_exception then
        results := results || jsonb_build_object('status', 'invalid', 'message', sqlerrm);
    end;
  end loop;
  return results;
end $$;

-- What changed in one ledger after `since` (a synced_at; null = everything), from one snapshot.
--
-- Entries come oldest change first, up to `page_size` (more if the last ones changed at the
-- same instant). While `more` is true, call again with `since` = `cursor`. The rest is small
-- and always fits: the ledger, its members and their names come every time, categories when
-- they changed, and every cycle when any of them did.
--
-- synced_at is stamped before its change is committed, so a change can appear behind a cursor
-- already past it. `checkpoint` is far enough back for that: longer than any change takes
-- (signed-in users' statements are stopped after 8 seconds). The next pull starts from the
-- first page's checkpoint, and sees a few rows again.
create function public.pull_ledger(
  ledger uuid, since timestamptz default null, page_size integer default 500
) returns jsonb
language sql stable security invoker set search_path = '' as $$
  with after as (
    select coalesce(pull_ledger.since, '-infinity'::timestamptz) as at
  ),
  page as (
    select * from (
      select 'income' as kind, i.synced_at, to_jsonb(i) as data
      from public.incomes i, after
      where i.ledger_id = pull_ledger.ledger and i.synced_at > after.at
      union all
      select 'expense', e.synced_at, to_jsonb(e)
      from public.expenses e, after
      where e.ledger_id = pull_ledger.ledger and e.synced_at > after.at
    ) entries
    order by synced_at
    fetch first (least(greatest(pull_ledger.page_size, 1), 1000)) rows with ties
  )
  select jsonb_build_object(
    'ledger', (select to_jsonb(l) from public.ledgers l where l.id = pull_ledger.ledger),
    'members', (
      select coalesce(jsonb_agg(to_jsonb(m)), '[]') from public.ledger_members m
      where m.ledger_id = pull_ledger.ledger
    ),
    'users', (
      select coalesce(jsonb_agg(to_jsonb(u)), '[]') from public.users u
      where u.id in (
        select m.user_id from public.ledger_members m where m.ledger_id = pull_ledger.ledger
      )
    ),
    'cycles', (
      select coalesce(jsonb_agg(to_jsonb(c)), '[]') from public.cycles c
      where c.ledger_id = pull_ledger.ledger and exists (
        select 1 from public.cycles changed, after
        where changed.ledger_id = pull_ledger.ledger and changed.synced_at > after.at
      )
    ),
    'categories', (
      select coalesce(jsonb_agg(to_jsonb(c)), '[]') from public.categories c, after
      where c.ledger_id = pull_ledger.ledger and c.synced_at > after.at
    ),
    'incomes', (
      select coalesce(jsonb_agg(p.data order by p.synced_at), '[]') from page p
      where p.kind = 'income'
    ),
    'expenses', (
      select coalesce(jsonb_agg(p.data order by p.synced_at), '[]') from page p
      where p.kind = 'expense'
    ),
    'cursor', (select max(p.synced_at) from page p),
    'more', (
      select count(*) >= least(greatest(pull_ledger.page_size, 1), 1000) from page p
    ),
    'checkpoint', now() - interval '10 seconds'
  )
$$;

revoke execute on function
  public.push_changes(jsonb), public.pull_ledger(uuid, timestamptz, integer)
from public, anon;
grant execute on function
  public.push_changes(jsonb), public.pull_ledger(uuid, timestamptz, integer)
to authenticated;
