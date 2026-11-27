-- Description: Fase 2 PRD Perbaikan Pengelolaan Admin (US-004, US-006, US-007)
-- 1. Tambah kolom is_active pada public.workshops untuk menonaktifkan bengkel tanpa menghapus data
-- 2. Tambah fungsi RPC public.set_admin_role untuk mengangkat/mencabut role admin secara aman
-- 3. Tambah tabel public.site_settings beserta RLS dan seed awal kontak sekretariat

-- ============================================================================
-- US-004: Status Aktif/Nonaktif Bengkel (workshops.is_active)
-- ============================================================================

alter table public.workshops
  add column if not exists is_active boolean not null default true;

-- ============================================================================
-- US-006: Manajemen Role Admin Secara Aman (set_admin_role)
-- ============================================================================

create or replace function public.set_admin_role(_target_user_id uuid, _grant boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  admin_count integer;
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'Hanya admin';
  end if;

  if not exists (select 1 from public.profiles where id = _target_user_id) then
    raise exception 'Pengguna tidak ditemukan';
  end if;

  if _grant then
    insert into public.user_roles (user_id, role)
    values (_target_user_id, 'admin')
    on conflict do nothing;
  else
    select count(*) into admin_count
    from public.user_roles
    where role = 'admin';

    if admin_count <= 1 and public.has_role(_target_user_id, 'admin') then
      raise exception 'Tidak dapat mencabut hak admin terakhir';
    end if;

    delete from public.user_roles
    where user_id = _target_user_id and role = 'admin';
  end if;
end $$;

grant execute on function public.set_admin_role(uuid, boolean) to authenticated;

-- ============================================================================
-- US-007: Pengaturan Organisasi Dinamis (site_settings)
-- ============================================================================

create table if not exists public.site_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

grant select on public.site_settings to anon, authenticated;
grant insert, update, delete on public.site_settings to authenticated;
alter table public.site_settings enable row level security;

drop policy if exists "site_settings public read" on public.site_settings;
create policy "site_settings public read" on public.site_settings
  for select to anon, authenticated
  using (true);

drop policy if exists "site_settings admin manage" on public.site_settings;
create policy "site_settings admin manage" on public.site_settings
  for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

insert into public.site_settings (key, value)
values ('secretariat_whatsapp', '6281234567890')
on conflict (key) do nothing;
