-- Helpers for the tests here, each of which includes this in its transaction.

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
