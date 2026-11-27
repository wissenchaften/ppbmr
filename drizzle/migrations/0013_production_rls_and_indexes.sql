-- Migration: 0013_production_rls_and_indexes.sql
-- Description: Production hardening:
-- 1. Enforce workshops.is_active = true on public reads (owners/admins can still see inactive rows)
-- 2. Set official PPBMR Secretariat WhatsApp number when still on placeholder
-- 3. Add analytics_events target integrity check & composite indexes

-- ============================================================================
-- 1. Restrict public read of inactive workshops at RLS level
-- ============================================================================
drop policy if exists "workshops public read" on public.workshops;
create policy "workshops public read" on public.workshops
  for select to anon, authenticated
  using (
    is_active = true
    or owner_id = auth.uid()
    or public.has_role(auth.uid(), 'admin')
  );

-- ============================================================================
-- 2. Official PPBMR Secretariat WhatsApp (+62 851-0347-2727)
-- ============================================================================
insert into public.site_settings (key, value)
values ('secretariat_whatsapp', '6285103472727')
on conflict (key) do update
  set value = excluded.value,
      updated_at = now()
  where public.site_settings.value = '6281234567890';

-- ============================================================================
-- 3. Analytics integrity & query performance indexes
-- ============================================================================
alter table public.analytics_events
  drop constraint if exists analytics_events_target_check;
alter table public.analytics_events
  add constraint analytics_events_target_check
  check (workshop_id is not null or article_id is not null);

create index if not exists workshops_active_sort_idx
  on public.workshops (is_active, sort_order, name);

create index if not exists articles_status_visibility_published_idx
  on public.articles (status, visibility, published_at desc);

create index if not exists analytics_events_workshop_created_idx
  on public.analytics_events (workshop_id, created_at desc);
