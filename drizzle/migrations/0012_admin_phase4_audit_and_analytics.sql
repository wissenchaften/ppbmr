-- Migration: 0012_admin_phase4_audit_and_analytics.sql
-- Description: Fase 4 PRD Perbaikan Pengelolaan Admin (US-011, US-012)
-- 1. Tabel public.admin_audit_logs + trigger otomatis untuk moderasi artikel, bengkel, pengajuan, & role
-- 2. Tabel public.analytics_events untuk pelacakan interaksi ringan (view, WhatsApp, rute)

-- ============================================================================
-- US-011: Audit Log Aktivitas Admin
-- ============================================================================

create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  action text not null,
  target_type text not null,
  target_id text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists admin_audit_logs_created_at_idx
  on public.admin_audit_logs (created_at desc);

grant select on public.admin_audit_logs to authenticated;
grant all on public.admin_audit_logs to service_role;
alter table public.admin_audit_logs enable row level security;

drop policy if exists "audit_logs admin read" on public.admin_audit_logs;
create policy "audit_logs admin read" on public.admin_audit_logs
  for select to authenticated
  using (public.has_role(auth.uid(), 'admin'));

-- Trigger: Artikel moderasi & hapus oleh admin
create or replace function public.log_article_moderation_audit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'admin') then
    return coalesce(new, old);
  end if;

  if tg_op = 'UPDATE' then
    if old.status is distinct from new.status
       or old.visibility is distinct from new.visibility then
      insert into public.admin_audit_logs (actor_id, action, target_type, target_id, details)
      values (
        auth.uid(),
        'article_moderated',
        'article',
        new.id::text,
        jsonb_build_object(
          'title', new.title,
          'from_status', old.status,
          'to_status', new.status,
          'visibility', new.visibility,
          'admin_note', new.admin_note
        )
      );
    end if;
    return new;
  elsif tg_op = 'DELETE' then
    insert into public.admin_audit_logs (actor_id, action, target_type, target_id, details)
    values (
      auth.uid(),
      'article_deleted',
      'article',
      old.id::text,
      jsonb_build_object(
        'title', old.title,
        'status', old.status
      )
    );
    return old;
  end if;

  return null;
end $$;

drop trigger if exists audit_article_moderation on public.articles;
create trigger audit_article_moderation
  after update or delete on public.articles
  for each row execute function public.log_article_moderation_audit();

-- Trigger: Perubahan pemilik, status aktif, atau hapus bengkel oleh admin
create or replace function public.log_workshop_admin_audit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'admin') then
    return coalesce(new, old);
  end if;

  if tg_op = 'UPDATE' then
    if old.owner_id is distinct from new.owner_id then
      insert into public.admin_audit_logs (actor_id, action, target_type, target_id, details)
      values (
        auth.uid(),
        'workshop_owner_changed',
        'workshop',
        new.id::text,
        jsonb_build_object(
          'name', new.name,
          'old_owner_id', old.owner_id,
          'new_owner_id', new.owner_id
        )
      );
    end if;

    if old.is_active is distinct from new.is_active then
      insert into public.admin_audit_logs (actor_id, action, target_type, target_id, details)
      values (
        auth.uid(),
        'workshop_status_changed',
        'workshop',
        new.id::text,
        jsonb_build_object(
          'name', new.name,
          'is_active', new.is_active
        )
      );
    end if;
    return new;
  elsif tg_op = 'DELETE' then
    insert into public.admin_audit_logs (actor_id, action, target_type, target_id, details)
    values (
      auth.uid(),
      'workshop_deleted',
      'workshop',
      old.id::text,
      jsonb_build_object(
        'name', old.name,
        'slug', old.slug
      )
    );
    return old;
  end if;

  return null;
end $$;

drop trigger if exists audit_workshop_admin on public.workshops;
create trigger audit_workshop_admin
  after update or delete on public.workshops
  for each row execute function public.log_workshop_admin_audit();

-- Trigger: Pemberian/pencabutan role admin
create or replace function public.log_role_audit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'admin') then
    return coalesce(new, old);
  end if;

  if tg_op = 'INSERT' and new.role = 'admin' then
    insert into public.admin_audit_logs (actor_id, action, target_type, target_id, details)
    values (
      auth.uid(),
      'admin_role_granted',
      'user_role',
      new.user_id::text,
      jsonb_build_object('role', new.role)
    );
    return new;
  elsif tg_op = 'DELETE' and old.role = 'admin' then
    insert into public.admin_audit_logs (actor_id, action, target_type, target_id, details)
    values (
      auth.uid(),
      'admin_role_revoked',
      'user_role',
      old.user_id::text,
      jsonb_build_object('role', old.role)
    );
    return old;
  end if;

  return coalesce(new, old);
end $$;

drop trigger if exists audit_admin_role_changes on public.user_roles;
create trigger audit_admin_role_changes
  after insert or delete on public.user_roles
  for each row execute function public.log_role_audit();

-- Trigger: Keputusan pengajuan bengkel baru
create or replace function public.log_workshop_application_audit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.status is distinct from new.status and public.has_role(auth.uid(), 'admin') then
    insert into public.admin_audit_logs (actor_id, action, target_type, target_id, details)
    values (
      auth.uid(),
      'workshop_application_' || new.status,
      'workshop_application',
      new.id::text,
      jsonb_build_object(
        'workshop_name', new.workshop_name,
        'status', new.status,
        'admin_note', new.admin_note
      )
    );
  end if;
  return new;
end $$;

drop trigger if exists audit_workshop_application on public.workshop_applications;
create trigger audit_workshop_application
  after update on public.workshop_applications
  for each row execute function public.log_workshop_application_audit();

-- ============================================================================
-- US-012: Analitik Interaksi Pengunjung
-- ============================================================================

create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  event_type text not null check (event_type in ('workshop_view', 'whatsapp_click', 'directions_click', 'article_view')),
  workshop_id uuid references public.workshops(id) on delete cascade,
  article_id uuid references public.articles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists analytics_events_created_at_idx
  on public.analytics_events (created_at desc);
create index if not exists analytics_events_workshop_id_idx
  on public.analytics_events (workshop_id);

grant insert on public.analytics_events to anon, authenticated;
grant select on public.analytics_events to authenticated;
grant all on public.analytics_events to service_role;
alter table public.analytics_events enable row level security;

drop policy if exists "analytics_events public insert" on public.analytics_events;
create policy "analytics_events public insert" on public.analytics_events
  for insert to anon, authenticated
  with check (true);

drop policy if exists "analytics_events admin or owner read" on public.analytics_events;
create policy "analytics_events admin or owner read" on public.analytics_events
  for select to authenticated
  using (
    public.has_role(auth.uid(), 'admin')
    or exists (
      select 1 from public.workshops w
      where w.id = workshop_id and w.owner_id = auth.uid()
    )
  );
