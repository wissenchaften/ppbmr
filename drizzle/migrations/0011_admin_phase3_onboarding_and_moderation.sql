-- Description: Fase 3 PRD Perbaikan Pengelolaan Admin (US-008)
-- Tabel public.workshop_applications untuk pengajuan pendaftaran bengkel baru & RPC approve_workshop_application

create table if not exists public.workshop_applications (
  id uuid primary key default gen_random_uuid(),
  applicant_id uuid not null,
  workshop_name text not null,
  address text not null,
  area text not null default 'Kota Malang',
  phone text,
  maps_url text,
  lat double precision,
  lng double precision,
  notes text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_note text,
  created_workshop_id uuid references public.workshops(id) on delete set null,
  created_at timestamptz not null default now()
);

grant select, insert, update on public.workshop_applications to authenticated;
grant all on public.workshop_applications to service_role;
alter table public.workshop_applications enable row level security;

drop policy if exists "applications own or admin read" on public.workshop_applications;
create policy "applications own or admin read" on public.workshop_applications
  for select to authenticated
  using (applicant_id = auth.uid() or public.has_role(auth.uid(), 'admin'));

drop policy if exists "applications own insert" on public.workshop_applications;
create policy "applications own insert" on public.workshop_applications
  for insert to authenticated
  with check (applicant_id = auth.uid() and status = 'pending');

drop policy if exists "applications admin update" on public.workshop_applications;
create policy "applications admin update" on public.workshop_applications
  for update to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

create or replace function public.approve_workshop_application(
  _application_id uuid,
  _lat double precision default null,
  _lng double precision default null
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  app_row public.workshop_applications%rowtype;
  base_slug text;
  candidate_slug text;
  new_ws_id uuid;
  final_lat double precision;
  final_lng double precision;
  wa_link text;
  digits text;
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'Hanya admin';
  end if;

  select * into app_row
  from public.workshop_applications
  where id = _application_id
  for update;

  if not found then
    raise exception 'Pengajuan tidak ditemukan';
  end if;

  if app_row.status <> 'pending' then
    raise exception 'Pengajuan sudah diproses sebelumnya';
  end if;

  base_slug := trim(both '-' from regexp_replace(lower(app_row.workshop_name), '[^a-z0-9]+', '-', 'g'));
  if base_slug is null or base_slug = '' then
    base_slug := 'bengkel-ppbmr';
  end if;

  candidate_slug := base_slug;
  if exists (select 1 from public.workshops where slug = candidate_slug) then
    candidate_slug := base_slug || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 4);
  end if;

  final_lat := coalesce(_lat, app_row.lat, -7.9797);
  final_lng := coalesce(_lng, app_row.lng, 112.6304);

  digits := regexp_replace(coalesce(app_row.phone, ''), '\D', '', 'g');
  if digits <> '' then
    if left(digits, 2) = '62' then
      wa_link := 'https://wa.me/' || digits;
    elsif left(digits, 1) = '0' then
      wa_link := 'https://wa.me/62' || substr(digits, 2);
    else
      wa_link := 'https://wa.me/' || digits;
    end if;
  end if;

  insert into public.workshops (
    slug,
    name,
    address,
    area,
    lat,
    lng,
    phone,
    whatsapp,
    maps_url,
    owner_id,
    is_active
  ) values (
    candidate_slug,
    app_row.workshop_name,
    app_row.address,
    app_row.area,
    final_lat,
    final_lng,
    app_row.phone,
    wa_link,
    app_row.maps_url,
    app_row.applicant_id,
    true
  )
  returning id into new_ws_id;

  insert into public.user_roles (user_id, role)
  values (app_row.applicant_id, 'member')
  on conflict do nothing;

  update public.workshop_applications
  set status = 'approved',
      created_workshop_id = new_ws_id
  where id = _application_id;

  return new_ws_id;
end $$;

grant execute on function public.approve_workshop_application(uuid, double precision, double precision) to authenticated;
