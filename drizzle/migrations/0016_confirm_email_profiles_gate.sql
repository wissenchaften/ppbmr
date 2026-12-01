-- Migration: 0016_confirm_email_profiles_gate.sql
-- Description: Gate public.profiles creation and first-admin bootstrap behind auth.users.email_confirmed_at,
--              backfill any confirmed users missing a profile, and clean up unconfirmed orphan profiles.

-- 1. Update handle_new_user() so unconfirmed signups do not enter public.profiles
--    or claim the initial admin role before verifying their email.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email_confirmed_at is null then
    return new;
  end if;

  if tg_op = 'UPDATE' and old.email_confirmed_at is not null then
    return new;
  end if;

  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name')
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = coalesce(excluded.full_name, public.profiles.full_name);

  perform pg_advisory_xact_lock(9481021);
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role)
    values (new.id, 'admin')
    on conflict do nothing;
  end if;

  return new;
end $$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- 2. Re-attach trigger to fire on both INSERT (OAuth / auto-confirmed) and
--    UPDATE of email_confirmed_at (email confirmation completion).
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert or update of email_confirmed_at on auth.users
  for each row
  when (new.email_confirmed_at is not null)
  execute function public.handle_new_user();

-- 3. Ensure every already-confirmed auth user has a profile row.
insert into public.profiles (id, email, full_name)
select
  u.id,
  u.email,
  coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name')
from auth.users u
where u.email_confirmed_at is not null
on conflict (id) do nothing;

-- 4. Remove unconfirmed orphan profiles that have no workshop, application, or role links.
delete from public.profiles p
using auth.users u
where p.id = u.id
  and u.email_confirmed_at is null
  and not exists (select 1 from public.workshops w where w.owner_id = p.id)
  and not exists (select 1 from public.workshop_applications a where a.applicant_id = p.id)
  and not exists (select 1 from public.user_roles r where r.user_id = p.id);
