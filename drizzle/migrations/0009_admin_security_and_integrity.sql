-- Migration: 0009_admin_security_and_integrity.sql
-- Description: Fase 1 PRD Perbaikan Pengelolaan Admin (US-001, US-002, US-003)
-- 1. Pengetatan policy Storage bucket article-covers & workshop-logos
-- 2. Pencabutan role 'member' otomatis saat pemilik bengkel dilepas/diganti (jika tidak punya bengkel lain)
-- 3. Reset published_at menjadi NULL saat artikel ditarik dari publikasi (unpublish) atau ditolak

-- ============================================================================
-- US-001: Pengetatan Policy Supabase Storage (article-covers & workshop-logos)
-- ============================================================================

-- Drop policy lama yang terlalu permisif pada article-covers
drop policy if exists "Authenticated users can upload article covers" on storage.objects;
drop policy if exists "Authenticated users can update article covers" on storage.objects;
drop policy if exists "Authenticated users can delete article covers" on storage.objects;

-- Policy baru article-covers: hanya pemilik folder (${userId}/...) atau admin
create policy "Authenticated users can upload article covers" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'article-covers'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.has_role(auth.uid(), 'admin')
    )
  );

create policy "Authenticated users can update article covers" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'article-covers'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.has_role(auth.uid(), 'admin')
    )
  )
  with check (
    bucket_id = 'article-covers'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.has_role(auth.uid(), 'admin')
    )
  );

create policy "Authenticated users can delete article covers" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'article-covers'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.has_role(auth.uid(), 'admin')
    )
  );

-- Drop policy lama yang terlalu permisif pada workshop-logos
drop policy if exists "Authenticated users can upload workshop logos" on storage.objects;
drop policy if exists "Authenticated users can update workshop logos" on storage.objects;
drop policy if exists "Authenticated users can delete workshop logos" on storage.objects;

-- Policy baru workshop-logos: hanya pemilik bengkel terkait (${workshopId}/...) atau admin
create policy "Authenticated users can upload workshop logos" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'workshop-logos'
    and (
      exists (
        select 1
        from public.workshops w
        where w.id::text = (storage.foldername(name))[1]
          and w.owner_id = auth.uid()
      )
      or public.has_role(auth.uid(), 'admin')
    )
  );

create policy "Authenticated users can update workshop logos" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'workshop-logos'
    and (
      exists (
        select 1
        from public.workshops w
        where w.id::text = (storage.foldername(name))[1]
          and w.owner_id = auth.uid()
      )
      or public.has_role(auth.uid(), 'admin')
    )
  )
  with check (
    bucket_id = 'workshop-logos'
    and (
      exists (
        select 1
        from public.workshops w
        where w.id::text = (storage.foldername(name))[1]
          and w.owner_id = auth.uid()
      )
      or public.has_role(auth.uid(), 'admin')
    )
  );

create policy "Authenticated users can delete workshop logos" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'workshop-logos'
    and (
      exists (
        select 1
        from public.workshops w
        where w.id::text = (storage.foldername(name))[1]
          and w.owner_id = auth.uid()
      )
      or public.has_role(auth.uid(), 'admin')
    )
  );

-- ============================================================================
-- US-002: Pencabutan Role 'member' Otomatis Saat Pemilik Bengkel Dilepas
-- ============================================================================

create or replace function public.assign_workshop_owner(_workshop_id uuid, _email text)
returns void language plpgsql security definer set search_path = public as $$
declare
  uid uuid;
  old_uid uuid;
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'Hanya admin';
  end if;

  select owner_id into old_uid
  from public.workshops
  where id = _workshop_id;

  if not found then
    raise exception 'Bengkel tidak ditemukan';
  end if;

  if _email is null or btrim(_email) = '' then
    update public.workshops set owner_id = null where id = _workshop_id;

    if old_uid is not null and not exists (
      select 1 from public.workshops where owner_id = old_uid
    ) then
      delete from public.user_roles
      where user_id = old_uid and role = 'member';
    end if;

    return;
  end if;

  select id into uid
  from public.profiles
  where lower(email) = lower(btrim(_email));

  if uid is null then
    raise exception 'Pengguna dengan email tersebut belum terdaftar';
  end if;

  update public.workshops set owner_id = uid where id = _workshop_id;
  insert into public.user_roles (user_id, role)
  values (uid, 'member')
  on conflict do nothing;

  if old_uid is not null and old_uid is distinct from uid and not exists (
    select 1 from public.workshops where owner_id = old_uid
  ) then
    delete from public.user_roles
    where user_id = old_uid and role = 'member';
  end if;
end $$;

-- ============================================================================
-- US-003: Reset published_at Saat Artikel Ditarik dari Publikasi (Unpublish)
-- ============================================================================

create or replace function public.guard_article_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'admin') then
    if new.status::text not in ('draft', 'pending') then
      new.status := 'pending';
    end if;
    new.published_at := null;
    new.admin_note := case when tg_op = 'UPDATE' then old.admin_note else null end;
  elsif new.status::text = 'published' then
    if tg_op = 'INSERT' or old.status::text <> 'published' then
      new.published_at := now();
    end if;
  else
    new.published_at := null;
  end if;

  return new;
end $$;
