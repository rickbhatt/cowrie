-- Invites: joining, the limit, leaving. Run with `bun run test:rls`.
-- Asha owns the ledger, Bina joins it, the rest are strangers.

begin;
\ir helpers.sql

-- An invite function answered with this status.
create function tests.status(label text, expected text, result jsonb) returns void
language plpgsql as $$
begin
  if result ->> 'status' is distinct from expected then
    raise exception 'FAILED: % (expected %, got %)', label, expected, result;
  end if;
  raise notice 'ok: %', label;
end $$;
create function tests.is(label text, expected text, actual text) returns void
language plpgsql as $$
begin
  if actual is distinct from expected then
    raise exception 'FAILED: % (expected %, got %)', label, expected, actual;
  end if;
  raise notice 'ok: %', label;
end $$;

create table tests.codes (name text primary key, code text);
grant select, insert, update on tests.codes to authenticated;
create function tests.code(name text) returns text language sql as $$
  select c.code from tests.codes c where c.name = $1
$$;

insert into auth.users (id, raw_user_meta_data)
select tests.id(n), jsonb_build_object('full_name', initcap(n))
from unnest(array['asha', 'bina', 'chad', 'dev', 'esha', 'farah', 'gita']) n;

select tests.login('asha');
insert into public.ledgers (id, name, owner_id, uses_cycles)
  values (tests.id('goa'), 'Goa', tests.id('asha'), false),
         (tests.id('gone'), 'Gone', tests.id('asha'), true);
insert into public.cycles (id, ledger_id, start_date, end_date)
  values (tests.id('period'), tests.id('goa'), '2026-12-03', '2026-12-09');

-- Making a code
insert into tests.codes select 'goa', public.create_invite(tests.id('goa')) ->> 'code';
select tests.is('a code has six clear characters', 'true',
  (tests.code('goa') ~ '^[2-9A-HJKMNP-Z]{6}$')::text);
select tests.is('it''s given again while it lasts', tests.code('goa'),
  public.create_invite(tests.id('goa')) ->> 'code');
select tests.is('five others fit', '5',
  public.create_invite(tests.id('goa')) ->> 'spots_left');
insert into tests.codes select 'gone', public.create_invite(tests.id('gone')) ->> 'code';
select tests.refused('phones can''t read invites', 'select 1 from private.invites');
select tests.refused('nor count misses', 'select 1 from private.invite_misses');
select tests.refused('nor look a code up past the count',
  $$select private.find_invite('AAAAAA')$$);

select tests.login('bina');
select tests.refused('only the owner invites', $$select public.create_invite(tests.id('goa'))$$);
select tests.login(null);
select tests.refused('signed out: no invites', $$select public.create_invite(tests.id('goa'))$$);
select tests.refused('signed out: no joining', $$select public.accept_invite('AAAAAA')$$);
select tests.refused('signed out: no preview', $$select public.preview_invite('AAAAAA')$$);
select tests.refused('signed out: no leaving', $$select public.leave_ledger(tests.id('goa'))$$);

-- Looking and joining
select tests.login('bina');
select tests.is('the preview says who invited you', 'Asha',
  public.preview_invite(tests.code('goa')) ->> 'owner_name');
select tests.is('and shows others'' initials only', '["A"]',
  public.preview_invite(tests.code('goa')) ->> 'initials');
select tests.is('and the period', '2026-12-09',
  public.preview_invite(tests.code('goa')) #>> '{period,end_date}');
select tests.is('looking isn''t joining', 'false',
  public.preview_invite(tests.code('goa')) ->> 'joined');
select tests.rows('nor reading', 0, 'select 1 from public.ledgers');
select tests.status('a code works typed in any way', 'ok',
  public.accept_invite(lower(left(tests.code('goa'), 3)) || ' ' || right(tests.code('goa'), 3)));
select tests.rows('joining gives the ledger', 1,
  $$select 1 from public.ledgers where id = tests.id('goa')$$);
select tests.rows('as a member', 1, $$
  select 1 from public.ledger_members where user_id = tests.id('bina') and role = 'member'$$);
select tests.is('the preview says you''re in', 'true',
  public.preview_invite(tests.code('goa')) ->> 'joined');
select tests.status('joining twice is fine', 'ok', public.accept_invite(tests.code('goa')));
select tests.login('asha');
select tests.status('the owner''s own code does nothing', 'ok',
  public.accept_invite(tests.code('goa')));
select tests.rows('and leaves them the owner', 1, $$
  select 1 from public.ledger_members where user_id = tests.id('asha') and role = 'owner'
    and ledger_id = tests.id('goa')$$);

-- Leaving and coming back
select tests.refused('the owner can''t leave', $$select public.leave_ledger(tests.id('goa'))$$);
select tests.login('bina');
select public.leave_ledger(tests.id('goa'));
select tests.rows('a member leaves', 0, 'select 1 from public.ledgers');
select tests.rows('and can still read that', 1, $$
  select 1 from public.ledger_members
  where user_id = tests.id('bina') and deleted_at is not null$$);
select tests.status('a live code brings them back', 'ok',
  public.accept_invite(tests.code('goa')));
select tests.rows('in one row, not removed', 1, $$
  select 1 from public.ledger_members where user_id = tests.id('bina') and deleted_at is null$$);

-- Removed by a phone whose clock is ahead
select tests.login('asha');
select tests.rows('the owner removes a member', 1, $$
  update public.ledger_members
  set deleted_at = now() + interval '1 hour', updated_at = now() + interval '1 hour'
  where user_id = tests.id('bina')$$);
select tests.login('bina');
select tests.status('the old code ends when someone is removed', 'invalid',
  public.accept_invite(tests.code('goa')));
select tests.login('asha');
update tests.codes set code = public.create_invite(tests.id('goa')) ->> 'code'
  where name = 'goa';
select tests.login('bina');
select tests.status('a new one lets them back in', 'ok',
  public.accept_invite(tests.code('goa')));
select tests.rows('newer than the removal', 1, $$
  select 1 from public.ledger_members
  where user_id = tests.id('bina') and updated_at > now() + interval '1 hour'$$);

-- The limit: the owner and five others
select tests.login('chad');
select public.accept_invite(tests.code('goa'));
select tests.login('dev');
select public.accept_invite(tests.code('goa'));
select tests.login('esha');
select public.accept_invite(tests.code('goa'));
select tests.login('farah');
select tests.status('the sixth person fits', 'ok', public.accept_invite(tests.code('goa')));
select tests.login('gita');
select tests.status('the seventh doesn''t', 'full', public.accept_invite(tests.code('goa')));
select tests.status('and sees that first', 'full', public.preview_invite(tests.code('goa')));
select tests.login('asha');
select tests.status('no code for a full ledger', 'full', public.create_invite(tests.id('goa')));
select tests.login('farah');
select tests.status('someone in it can still open the link', 'ok',
  public.preview_invite(tests.code('goa')));
select public.leave_ledger(tests.id('goa'));

-- Codes that stopped working
select tests.login('asha');
update public.ledgers set deleted_at = now() where id = tests.id('gone');
select tests.refused('no code for a deleted ledger',
  $$select public.create_invite(tests.id('gone'))$$);
select tests.login('gita');
select tests.status('a deleted ledger''s code is unknown', 'invalid',
  public.preview_invite(tests.code('gone')));
select tests.admin();
update private.invites set expires_at = now() - interval '1 second';
select tests.login('gita');
select tests.status('a code expires', 'expired', public.accept_invite(tests.code('goa')));
select tests.login('asha');
select tests.is('then the owner gets another', 'true',
  (public.create_invite(tests.id('goa')) ->> 'code' <> tests.code('goa'))::text);
update tests.codes set code = public.create_invite(tests.id('goa')) ->> 'code'
  where name = 'goa';

-- Guessing
select tests.login('dev');
do $$ begin
  for i in 1..20 loop perform public.preview_invite('AAAAA'); end loop;
end $$;
select tests.status('twenty wrong codes stop someone', 'too_many',
  public.preview_invite(tests.code('goa')));
select tests.login('gita');
select tests.status('but nobody else', 'ok', public.preview_invite(tests.code('goa')));
select tests.admin();
update private.invite_misses set since = now() - interval '61 minutes';
select tests.login('dev');
select tests.status('for an hour', 'ok', public.preview_invite(tests.code('goa')));

-- The owner's Plus lapses
select tests.admin();
create or replace function private.has_plus(user_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$ select false $$;
select tests.login('asha');
select tests.status('lapsed: no new code', 'locked', public.create_invite(tests.id('goa')));
select tests.login('gita');
select tests.status('lapsed: no joining', 'locked', public.accept_invite(tests.code('goa')));
select tests.login('chad');
select public.leave_ledger(tests.id('goa'));
select tests.rows('lapsed: a member can still leave', 0, 'select 1 from public.ledgers');

-- Accounts
select tests.login('dev');
select public.delete_account();
select tests.admin();
select tests.rows('a deleted account''s misses go with it', 0,
  $$select 1 from private.invite_misses where user_id = tests.id('dev')$$);

rollback;
