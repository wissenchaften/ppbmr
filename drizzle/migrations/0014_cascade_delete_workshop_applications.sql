-- Migration: 0014_cascade_delete_workshop_applications.sql
-- Description: Hapus otomatis riwayat pengajuan bengkel terkait saat bengkel dihapus (ON DELETE CASCADE)

alter table public.workshop_applications
  drop constraint if exists workshop_applications_created_workshop_id_fkey;

alter table public.workshop_applications
  add constraint workshop_applications_created_workshop_id_fkey
  foreign key (created_workshop_id)
  references public.workshops(id)
  on delete cascade;

-- Bersihkan riwayat pengajuan berstatus 'approved' yang bengkelnya sudah terhapus sebelumnya
delete from public.workshop_applications
where status = 'approved'
  and created_workshop_id is null;
