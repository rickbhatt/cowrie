-- What a hosted Supabase project has before our migrations, just enough to run them on plain
-- Postgres. Only for scripts/test-rls.mjs; never pushed.

create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create role supabase_auth_admin nologin;
-- Migrations run as this role: not a superuser, but past RLS.
create role postgres login createrole bypassrls;
grant anon, authenticated, service_role, supabase_auth_admin to postgres;

alter database postgres owner to postgres;
grant all on schema public to postgres;
grant usage on schema public to anon, authenticated, service_role;
-- Older projects grant everything on new tables, so the migration has to take it back.
alter default privileges for role postgres in schema public
  grant all on tables to anon, authenticated, service_role;

create schema auth;
grant usage on schema auth to postgres, anon, authenticated, service_role, supabase_auth_admin;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
grant all on auth.users to postgres, supabase_auth_admin;

create function auth.uid() returns uuid language sql stable as $$
  select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
$$;

create publication supabase_realtime;
alter publication supabase_realtime owner to postgres;
