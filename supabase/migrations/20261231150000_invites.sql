-- Invites: how people get into a shared ledger, and how they leave it.
--
-- An invite is a 6-character code that works for everyone who has it until it expires, while
-- there's room. Phones can't read or write the tables here: they're in `private`, and only
-- the functions below use them.
--
-- The functions return {"status": …} instead of failing, so the app can say what's wrong:
--   ok         done
--   invalid    no such code, or its ledger was deleted
--   expired    the code has expired
--   full       the owner and 5 others are in it already
--   locked     the owner has no Cowrie Plus
--   too_many   too many wrong codes from this person: try again later

create table private.invites (
  -- No 0/O or 1/I/L, which look alike.
  code text primary key check (code ~ '^[2-9A-HJKMNP-Z]{6}$'),
  ledger_id uuid not null references public.ledgers (id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days'
);
create index invites_ledger_idx on private.invites (ledger_id);

-- Wrong codes per person, so nobody can go through codes until one works.
create table private.invite_misses (
  user_id uuid primary key references auth.users (id) on delete cascade,
  misses integer not null,
  since timestamptz not null
);

alter table private.invites enable row level security;
alter table private.invite_misses enable row level security;

create function private.member_limit() returns integer
language sql immutable set search_path = '' as $$
  select 6
$$;

create function private.member_count(ledger uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.ledger_members m
  where m.ledger_id = member_count.ledger and m.deleted_at is null
$$;

create function private.new_invite_code() returns text
language sql volatile set search_path = '' as $$
  select string_agg(
    substr('23456789ABCDEFGHJKMNPQRSTUVWXYZ', get_byte(random.bytes, n) % 31 + 1, 1), ''
  )
  from (select uuid_send(gen_random_uuid()) as bytes) random, generate_series(0, 5) n
$$;

-- Someone the owner removed can't come back with the code they joined with.
create function private.end_invites() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.invites where ledger_id = new.ledger_id;
  return new;
end $$;

create trigger end_invites after update of deleted_at on public.ledger_members
  for each row
  when (
    old.deleted_at is null and new.deleted_at is not null
    and new.user_id is distinct from auth.uid()
  )
  execute function private.end_invites();

-- Checks a code for the caller, counting wrong ones: the ledger it's for, or what's wrong.
create function private.find_invite(code text, out status text, out ledger_id uuid)
language plpgsql security definer set search_path = '' as $$
declare
  me constant uuid := (select auth.uid());
  invite private.invites;
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;

  if exists (
    select 1 from private.invite_misses m
    where m.user_id = me and m.misses >= 20 and m.since > now() - interval '1 hour'
  ) then
    status := 'too_many';
    return;
  end if;

  select i.* into invite
  from private.invites i
  join public.ledgers l on l.id = i.ledger_id and l.deleted_at is null
  where i.code = upper(regexp_replace(find_invite.code, '[^0-9A-Za-z]', '', 'g'));

  if invite.code is null then
    insert into private.invite_misses as m (user_id, misses, since) values (me, 1, now())
    on conflict (user_id) do update set
      misses = case when m.since > now() - interval '1 hour' then m.misses + 1 else 1 end,
      since = case when m.since > now() - interval '1 hour' then m.since else now() end;
    status := 'invalid';
    return;
  end if;

  ledger_id := invite.ledger_id;
  status := case when invite.expires_at > now() then 'ok' else 'expired' end;
end $$;

-- A code for a ledger the caller owns. The last one is given again while it has a day left.
create function public.create_invite(ledger uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me constant uuid := (select auth.uid());
  spots integer;
  invite private.invites;
begin
  perform 1 from public.ledgers l
  where l.id = create_invite.ledger and l.owner_id = me and l.deleted_at is null
  for update;
  if not found then
    raise exception 'Not your ledger' using errcode = '42501';
  end if;
  if not private.has_plus(me) then
    return jsonb_build_object('status', 'locked');
  end if;
  spots := private.member_limit() - private.member_count(create_invite.ledger);
  if spots <= 0 then
    return jsonb_build_object('status', 'full');
  end if;

  delete from private.invites where expires_at < now() - interval '30 days';

  select i.* into invite from private.invites i
  where i.ledger_id = create_invite.ledger and i.expires_at > now() + interval '1 day'
  order by i.expires_at desc limit 1;

  while invite.code is null loop
    insert into private.invites (code, ledger_id)
    values (private.new_invite_code(), create_invite.ledger)
    on conflict (code) do nothing
    returning * into invite;
  end loop;

  return jsonb_build_object(
    'status', 'ok', 'code', invite.code, 'expires_at', invite.expires_at, 'spots_left', spots
  );
end $$;

-- What someone sees before joining. Of the people in it, only the owner's name and the
-- others' initials.
create function public.preview_invite(code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me constant uuid := (select auth.uid());
  -- The app is for India; the server's clock is UTC.
  today constant date := (now() at time zone 'Asia/Kolkata')::date;
  found_invite record;
  l public.ledgers;
  joined boolean;
begin
  select * into found_invite from private.find_invite(preview_invite.code);
  if found_invite.status <> 'ok' then
    return jsonb_build_object('status', found_invite.status);
  end if;
  select * into l from public.ledgers where id = found_invite.ledger_id;
  joined := exists (
    select 1 from public.ledger_members m
    where m.ledger_id = l.id and m.user_id = me and m.deleted_at is null
  );
  if not joined and not private.has_plus(l.owner_id) then
    return jsonb_build_object('status', 'locked');
  end if;
  if not joined and private.member_count(l.id) >= private.member_limit() then
    return jsonb_build_object('status', 'full');
  end if;

  return jsonb_build_object(
    'status', 'ok',
    'ledger_id', l.id,
    'name', l.name,
    'icon', l.icon,
    'color', l.color,
    'joined', joined,
    'owner_name', (select u.name from public.users u where u.id = l.owner_id),
    'initials', (
      select jsonb_agg(upper(left(u.name, 1)) order by m.role = 'owner' desc, m.joined_at)
      from public.ledger_members m join public.users u on u.id = m.user_id
      where m.ledger_id = l.id and m.deleted_at is null
    ),
    -- Null when the owner's phone hasn't made today's cycle yet.
    'period', (
      select jsonb_build_object('start_date', c.start_date, 'end_date', c.end_date)
      from public.cycles c
      where c.ledger_id = l.id and c.deleted_at is null
        and (not l.uses_cycles or today between c.start_date and c.end_date)
      order by c.start_date desc limit 1
    )
  );
end $$;

-- Joins the ledger, or does nothing for someone already in it.
create function public.accept_invite(code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me constant uuid := (select auth.uid());
  found_invite record;
  l public.ledgers;
begin
  select * into found_invite from private.find_invite(accept_invite.code);
  if found_invite.status <> 'ok' then
    return jsonb_build_object('status', found_invite.status);
  end if;

  -- One at a time per ledger, so two people can't take the last spot.
  select * into l from public.ledgers where id = found_invite.ledger_id for update;
  if l.deleted_at is not null then
    return jsonb_build_object('status', 'invalid');
  end if;
  if exists (
    select 1 from public.ledger_members m
    where m.ledger_id = l.id and m.user_id = me and m.deleted_at is null
  ) then
    return jsonb_build_object('status', 'ok', 'ledger_id', l.id);
  end if;
  if not private.has_plus(l.owner_id) then
    return jsonb_build_object('status', 'locked');
  end if;
  if private.member_count(l.id) >= private.member_limit() then
    return jsonb_build_object('status', 'full');
  end if;

  -- Coming back: newer than the removal, whatever the clock of the phone that made it.
  insert into public.ledger_members as m (ledger_id, user_id, role)
  values (l.id, me, 'member')
  on conflict (ledger_id, user_id) do update set
    deleted_at = null, joined_at = now(),
    updated_at = greatest(now(), m.updated_at + interval '1 millisecond');
  return jsonb_build_object('status', 'ok', 'ledger_id', l.id);
end $$;

-- A member leaves; the owner can't. Works without Plus: it's about access.
create function public.leave_ledger(ledger uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me constant uuid := (select auth.uid());
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.ledgers l
    where l.id = leave_ledger.ledger and l.owner_id = me
  ) then
    raise exception 'The owner can''t leave their ledger' using errcode = '42501';
  end if;
  update public.ledger_members m set
    deleted_at = now(), updated_at = greatest(now(), m.updated_at + interval '1 millisecond')
  where m.ledger_id = leave_ledger.ledger and m.user_id = me and m.deleted_at is null;
end $$;

revoke execute on function
  private.member_limit(), private.member_count(uuid), private.new_invite_code(),
  private.end_invites(), private.find_invite(text),
  public.create_invite(uuid), public.preview_invite(text), public.accept_invite(text),
  public.leave_ledger(uuid)
from public, anon;
grant execute on function
  public.create_invite(uuid), public.preview_invite(text), public.accept_invite(text),
  public.leave_ledger(uuid)
to authenticated;
