-- Settings > Account > Delete account: the signed-in user leaves every shared ledger, the
-- ledgers they own are deleted for everyone in them, and their sign-in is removed.
--
-- Ledgers and memberships are soft-deleted, like everywhere else, so the other members'
-- phones hear about it. The person's row stays only while something still points at it: the
-- entries they added to other people's ledgers keep their name.

create function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  me constant uuid := (select auth.uid());
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;

  update public.ledgers set deleted_at = now(), updated_at = now()
  where owner_id = me and deleted_at is null;

  update public.ledger_members set deleted_at = now(), updated_at = now()
  where user_id = me and deleted_at is null;

  update public.users set deleted_at = now(), updated_at = now() where id = me;

  delete from public.users u
  where u.id = me
    and not exists (select 1 from public.ledgers l where l.owner_id = me)
    and not exists (select 1 from public.ledger_members m where m.user_id = me)
    and not exists (select 1 from public.incomes i where i.created_by = me)
    and not exists (select 1 from public.expenses e where e.created_by = me);

  -- Takes the sessions and the Google identity with it.
  delete from auth.users where id = me;
end $$;

revoke execute on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
