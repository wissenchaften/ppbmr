# Audit & Roadmap Perbaikan Pengelolaan Admin — PPBMR

Dokumen ini berisi hasil audit teknis dan operasional terhadap kapabilitas **pengelolaan oleh Admin PPBMR**, mencakup celah antarmuka `/admin`, ketidakkonsistenan logika/trigger database, risiko keamanan RLS/Storage, serta konfigurasi organisasi yang sebelumnya masih _hardcoded_.

> **Status Terkini (27 November 2026):** Seluruh 14 temuan prioritas (**Sprint 1–4**) telah selesai diimplementasikan melalui [PRD Perbaikan Pengelolaan Admin](../tasks/prd-perbaikan-pengelolaan-admin.md) pada migrasi `0009`–`0012` dan komponen terkait. Beberapa perluasan opsional (seperti _force reset password_ oleh admin via `SUPABASE_SERVICE_ROLE_KEY`, _bulk actions_ artikel, pengumuman PPBMR tanpa `workshop_id`, dan webhook notifikasi eksternal) dicatat secara eksplisit pada bagian masing-masing.

---

## Ringkasan Eksekutif

| Prioritas       | Fokus Utama                                                                                      | Jumlah Temuan | Status Implementasi   |
| :-------------- | :----------------------------------------------------------------------------------------------- | :-----------: | :-------------------- |
| **P0 — Kritis** | Keamanan Storage RLS, pencabutan hak akses mantan pemilik, & integritas timestamp publikasi      |       3       | ✅ Selesai (Fase 1)   |
| **P1 — Tinggi** | Ketiadaan CRUD bengkel, manajemen akun/role admin, pengaturan organisasi global, & edit kategori |       5       | ✅ Selesai (Fase 2–3) |
| **P2 — Sedang** | Efisiensi moderasi artikel, visibilitas kualitas data bengkel, & notifikasi operasional          |       4       | ✅ Selesai (Fase 3)   |
| **P3 — Rendah** | Audit log aktivitas admin, ekspor laporan, & analitik interaksi                                  |       2       | ✅ Selesai (Fase 4)   |

---

## Temuan P0 — Kritis (Keamanan, Hak Akses & Integritas Data)

### P0-1. Policy Supabase Storage Mengizinkan Pengguna Login Menghapus/Menimpa File Milik Pihak Lain

- **Status:** ✅ **Selesai** — [`drizzle/migrations/0009_admin_security_and_integrity.sql`](../drizzle/migrations/0009_admin_security_and_integrity.sql), [`src/lib/storage.ts`](../src/lib/storage.ts), [`src/test/storage.test.ts`](../src/test/storage.test.ts)
- **Masalah Awal**: Policy `UPDATE` dan `DELETE` pada `storage.objects` untuk bucket `article-covers` dan `workshop-logos` (`0004` & `0006`) hanya memeriksa `bucket_id` untuk peran `authenticated` tanpa memvalidasi kepemilikan folder maupun peran `admin`.
- **Perbaikan yang Diterapkan**:
  - Memperbarui policy `INSERT`, `UPDATE`, `DELETE` pada `article-covers` agar dibatasi pada `(storage.foldername(name))[1] = auth.uid()::text` atau `public.has_role(auth.uid(), 'admin')`.
  - Memperbarui policy `INSERT`, `UPDATE`, `DELETE` pada `workshop-logos` agar dibatasi pada pemilik `workshops.owner_id` sesuai folder `${workshopId}` atau `admin`.
  - Menambahkan guard pada `uploadArticleCover` & `uploadWorkshopLogo` untuk menolak `userId`/`workshopId` kosong.

---

### P0-2. Pelepasan Pemilik Bengkel Tidak Mencabut Role `member`

- **Status:** ✅ **Selesai** — [`drizzle/migrations/0009_admin_security_and_integrity.sql`](../drizzle/migrations/0009_admin_security_and_integrity.sql) (`assign_workshop_owner`)
- **Masalah Awal**: Saat admin melepas pemilik via `assign_workshop_owner(_workshop_id, '')`, hanya `workshops.owner_id` yang di-set `null`, sedangkan baris `'member'` di `public.user_roles` tidak dihapus sehingga mantan pemilik masih lolos `is_member()`.
- **Perbaikan yang Diterapkan**:
  - Memperbarui RPC `assign_workshop_owner` agar memeriksa `old_owner_id` ketika pemilik dilepas atau diganti; jika `old_owner_id` tidak lagi memiliki bengkel lain, baris `role = 'member'` miliknya otomatis dihapus (tanpa menyentuh role `'admin'`).

---

### P0-3. Aksi _Unpublish_ Admin Tidak Mengosongkan `published_at`

- **Status:** ✅ **Selesai** — [`drizzle/migrations/0009_admin_security_and_integrity.sql`](../drizzle/migrations/0009_admin_security_and_integrity.sql) (`guard_article_status`), [`src/lib/admin-helpers.ts`](../src/lib/admin-helpers.ts) (`buildModerationUpdatePayload`), [`src/routes/admin.tsx`](../src/routes/admin.tsx)
- **Masalah Awal**: Ketika admin melakukan _Unpublish_ atau penolakan, `published_at` tidak ikut di-reset menjadi `null`.
- **Perbaikan yang Diterapkan**:
  - Memperbarui trigger `guard_article_status` sehingga setiap transisi status keluar dari `'published'` otomatis menyetel `new.published_at := null` baik untuk admin maupun non-admin.
  - Menyertakan `published_at: null` dari sisi klien melalui `buildModerationUpdatePayload`.

---

## Temuan P1 — Tinggi (Celah Operasional Inti Admin)

### P1-1. Belum Ada UI CRUD Data Bengkel & Pengaturan `sort_order` di `/admin`

- **Status:** ✅ **Selesai** — [`drizzle/migrations/0010_admin_phase2_operations.sql`](../drizzle/migrations/0010_admin_phase2_operations.sql), [`src/components/admin/WorkshopManagement.tsx`](../src/components/admin/WorkshopManagement.tsx), [`src/routes/admin.tsx`](../src/routes/admin.tsx), [`src/routes/index.tsx`](../src/routes/index.tsx)
- **Masalah Awal**: Admin belum memiliki antarmuka di `/admin` untuk menambah bengkel baru, mengedit profil/koordinat, mengatur `sort_order`, menonaktifkan sementara, maupun menghapus bengkel.
- **Perbaikan yang Diterapkan**:
  - Menambahkan kolom `workshops.is_active` (`DEFAULT true NOT NULL`) dan filter katalog publik di [`src/routes/index.tsx`](../src/routes/index.tsx).
  - Membangun tab **Kelola Bengkel** (`WorkshopManagement`) dengan dialog **Tambah/Edit Bengkel** (slug otomatis, `Deteksi Titik` Google Maps, `sort_order`, layanan, sakelar `is_active`) serta hapus dengan `AlertDialog`.

---

### P1-2. Tidak Ada Manajemen Pengguna, Role Admin, & Reset Password di `/admin`

- **Status:** ✅ **Selesai (dengan catatan Out of Scope)** — [`drizzle/migrations/0010_admin_phase2_operations.sql`](../drizzle/migrations/0010_admin_phase2_operations.sql) (`set_admin_role`), [`src/components/admin/UserAccessManagement.tsx`](../src/components/admin/UserAccessManagement.tsx), [`src/routes/auth.tsx`](../src/routes/auth.tsx), [`src/routes/dashboard.tsx`](../src/routes/dashboard.tsx)
- **Masalah Awal**: Penambahan admin hanya terjadi pada pendaftar pertama, tidak ada daftar akun pengguna, dan tidak ada alur lupa/ganti kata sandi.
- **Perbaikan yang Diterapkan**:
  - Menambahkan RPC `set_admin_role(_target_user_id, _grant)` dengan pengaman anti-cabut admin terakhir serta tab **Pengguna & Akses** di `/admin`.
  - Menambahkan alur mandiri **Lupa kata sandi?** (`resetPasswordForEmail` + mode `/auth?mode=reset` / `PASSWORD_RECOVERY`) di [`src/routes/auth.tsx`](../src/routes/auth.tsx) dan bagian **Keamanan Akun & Kata Sandi** (`updateUser`) di [`src/routes/dashboard.tsx`](../src/routes/dashboard.tsx).
  - _Catatan_: Reset kata sandi paksa oleh admin bagi akun tanpa akses email tetap ditangani via Supabase Auth Dashboard (sesuai _Out of Scope_ PRD karena memerlukan `SUPABASE_SERVICE_ROLE_KEY`).

---

### P1-3. Konfigurasi Organisasi & Konten Beranda Masih _Hardcoded_ di Kode

- **Status:** ✅ **Selesai** — [`drizzle/migrations/0010_admin_phase2_operations.sql`](../drizzle/migrations/0010_admin_phase2_operations.sql) (`site_settings`), [`src/components/admin/SiteSettingsManagement.tsx`](../src/components/admin/SiteSettingsManagement.tsx), [`src/routes/index.tsx`](../src/routes/index.tsx)
- **Masalah Awal**: Nomor WhatsApp Sekretariat (`6281234567890`) dan angka statistik wilayah (`3`) tertanam _hardcoded_ di `index.tsx`.
- **Perbaikan yang Diterapkan**:
  - Menambahkan tabel `public.site_settings` (RLS baca publik, kelola admin) dan tab **Pengaturan** di `/admin` untuk mengelola WhatsApp Sekretariat secara dinamis.
  - Menghitung jumlah wilayah layanan aktif di beranda secara dinamis via `countActiveAreas(workshops)`.
  - _Catatan_: Alias username login admin `"pbmr malang raya"` di `auth.tsx` dipertahankan untuk kompatibilitas mundur.

---

### P1-4. Belum Ada Alur Pendaftaran Calon Anggota Bengkel Baru yang Terstruktur

- **Status:** ✅ **Selesai** — [`drizzle/migrations/0011_admin_phase3_onboarding_and_moderation.sql`](../drizzle/migrations/0011_admin_phase3_onboarding_and_moderation.sql), [`src/routes/dashboard.tsx`](../src/routes/dashboard.tsx) (`WorkshopApplicationPanel`), [`src/components/admin/WorkshopApplications.tsx`](../src/components/admin/WorkshopApplications.tsx)
- **Masalah Awal**: Pengguna baru tanpa bengkel hanya melihat pesan statis _"Bengkel Belum Terhubung"_ tanpa alur pengajuan di sistem.
- **Perbaikan yang Diterapkan**:
  - Menambahkan tabel `workshop_applications` dan RPC `approve_workshop_application` untuk menyetujui pengajuan dalam satu langkah (membuat bengkel + menautkan `owner_id` + memberi role `member`).
  - Menyediakan formulir pengajuan dan riwayat status di `/dashboard`, serta antrean verifikasi **Pengajuan Bengkel Baru** (dengan badge jumlah pending) di tab **Kelola Bengkel** `/admin`.

---

### P1-5. Manajemen Kategori Artikel Tidak Mendukung Edit & Pengurutan (`sort_order`)

- **Status:** ✅ **Selesai** — [`src/routes/admin.tsx`](../src/routes/admin.tsx) (`CategoryManagement`)
- **Masalah Awal**: Admin hanya bisa menambah dan menghapus kategori tanpa bisa mengedit nama/slug/urutan maupun melihat jumlah artikel terdampak.
- **Perbaikan yang Diterapkan**:
  - Menambahkan dialog **Edit Kategori** (ubah nama, slug, dan `sort_order`) serta menampilkan jumlah artikel yang menggunakan kategori tersebut pada kartu maupun dialog konfirmasi hapus.

---

## Temuan P2 — Sedang (Efisiensi Moderasi, Kualitas Data & UX `/admin`)

### P2-1. Tab _Semua Artikel_ Belum Memiliki Filter Kategori, Pagination, dan Aksi Massal

- **Status:** ✅ **Selesai (Inti) / Opsional Lanjutan** — [`src/routes/admin.tsx`](../src/routes/admin.tsx) (`ArticleList`)
- **Masalah Awal**: Tab _Semua Artikel_ tidak punya filter kategori, filter visibilitas, pagination, dan aksi massal.
- **Perbaikan yang Diterapkan**:
  - Menambahkan filter dropdown **Kategori**, dropdown **Visibilitas** (`public`/`members`), dan **Pagination** (15 artikel per halaman).
  - _Opsional lanjutan_: Pemilihan multi-item untuk moderasi/hapus massal belum ditambahkan dan dapat dibuat jika volume artikel meningkat.

---

### P2-2. Alur Catatan Moderasi & Kemampuan Edit/Terbit oleh Admin Masih Terbatas

- **Status:** ✅ **Selesai (Inti) / Opsional Lanjutan** — [`src/routes/admin.tsx`](../src/routes/admin.tsx) (`ArticleList`), [`src/lib/admin-helpers.ts`](../src/lib/admin-helpers.ts) (`isRejectionNoteValid`)
- **Masalah Awal**: Menolak artikel tidak mewajibkan `admin_note`, input catatan tidak memuat catatan lama, dan admin tidak bisa menyunting artikel di pratinjau.
- **Perbaikan yang Diterapkan**:
  - Memuat `a.admin_note` sebelumnya ke input catatan dan mewajibkan catatan alasan (`isRejectionNoteValid`) saat menekan tombol **Tolak**.
  - Menambahkan mode **Edit Ringan** langsung di modal pratinjau artikel admin (`MarkdownEditor`).
  - _Opsional lanjutan_: Dukungan artikel pengumuman resmi PPBMR tanpa `workshop_id` (`articles.workshop_id nullable`) ditunda untuk menjaga kesederhanaan relasi bengkel saat ini.

---

### P2-3. Tidak Ada Pemantauan Kualitas & Kelengkapan Data Bengkel di `/admin`

- **Status:** ✅ **Selesai** — [`src/lib/admin-helpers.ts`](../src/lib/admin-helpers.ts) (`getWorkshopQualityFlags`), [`src/components/admin/WorkshopManagement.tsx`](../src/components/admin/WorkshopManagement.tsx), [`src/routes/admin.tsx`](../src/routes/admin.tsx) (`Owners`)
- **Masalah Awal**: Tab admin sebelumnya tidak memperlihatkan wilayah dan indikator kelengkapan data bengkel.
- **Perbaikan yang Diterapkan**:
  - Menampilkan wilayah (`area`) dan indikator kelengkapan (`Logo`, `Link Maps`, `Kontak WA/Telp`) di daftar bengkel dan tab _Pemilik Bengkel_, ditambah filter **Data Belum Lengkap** di tab _Kelola Bengkel_.

---

### P2-4. Tidak Ada Notifikasi Real-Time / Peringatan Tugas Baru untuk Admin

- **Status:** ✅ **Selesai (In-App) / Opsional Lanjutan** — [`src/components/SiteHeader.tsx`](../src/components/SiteHeader.tsx), [`src/routes/admin.tsx`](../src/routes/admin.tsx)
- **Masalah Awal**: Admin harus membuka `/admin` manual untuk mengetahui apakah ada artikel `pending`.
- **Perbaikan yang Diterapkan**:
  - Menampilkan badge jumlah artikel `pending` pada menu **Admin** di `SiteHeader` (desktop & mobile), serta badge pengajuan bengkel baru pada tab **Kelola Bengkel**.
  - _Opsional lanjutan_: Webhook/notifikasi eksternal via WhatsApp atau email tidak termasuk dalam cakupan fase awal.

---

## Temuan P3 — Rendah (Tata Kelola, Audit & Analitik)

### P3-1. Belum Ada Audit Log Aktivitas Admin & Moderasi

- **Status:** ✅ **Selesai** — [`drizzle/migrations/0012_admin_phase4_audit_and_analytics.sql`](../drizzle/migrations/0012_admin_phase4_audit_and_analytics.sql), [`src/components/admin/AuditAndAnalytics.tsx`](../src/components/admin/AuditAndAnalytics.tsx)
- **Masalah Awal**: Tidak ada riwayat historis tindakan administratif antar-admin.
- **Perbaikan yang Diterapkan**:
  - Membuat tabel `admin_audit_logs` beserta 4 trigger otomatis (`audit_article_moderation`, `audit_workshop_admin`, `audit_admin_role_changes`, `audit_workshop_application`) dan menampilkannya pada tab **Riwayat & Analitik** di `/admin`.

---

### P3-2. Belum Ada Fitur Ekspor Data Anggota & Analitik Keterlibatan

- **Status:** ✅ **Selesai** — [`drizzle/migrations/0012_admin_phase4_audit_and_analytics.sql`](../drizzle/migrations/0012_admin_phase4_audit_and_analytics.sql), [`src/lib/admin-helpers.ts`](../src/lib/admin-helpers.ts) (`buildWorkshopsCsv`), [`src/lib/analytics.ts`](../src/lib/analytics.ts), [`src/components/admin/WorkshopManagement.tsx`](../src/components/admin/WorkshopManagement.tsx), [`src/components/admin/AuditAndAnalytics.tsx`](../src/components/admin/AuditAndAnalytics.tsx)
- **Masalah Awal**: Belum ada ekspor CSV data anggota maupun metrik interaksi pengunjung.
- **Perbaikan yang Diterapkan**:
  - Menambahkan tombol **Ekspor CSV** pada tab _Kelola Bengkel_ dengan format UTF-8 BOM ramah Excel.
  - Menambahkan tabel `analytics_events` dan pelacakan ringan (`workshop_view`, `whatsapp_click`, `directions_click`, `article_view`) di beranda, profil bengkel, menu rute, dan halaman artikel, serta ringkasan KPI & Top 5 bengkel di tab **Riwayat & Analitik** `/admin`.

---

## Ringkasan Roadmap & Status Eksekusi

| Tahap / Sprint                                 | Item yang Dikerjakan                                                                                                                                                               | Referensi Temuan             | Migrasi & Status |
| :--------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------- | :--------------- |
| **Sprint 1 — Penguatan Keamanan & Integritas** | Perbaikan RLS Storage (`article-covers`, `workshop-logos`), pencabutan role `member` saat unassign owner, reset `published_at` saat unpublish                                      | P0-1, P0-2, P0-3             | ✅ `0009`        |
| **Sprint 2 — Kelengkapan Operasional Admin**   | UI CRUD Bengkel & `sort_order`, Manajemen Pengguna/Role/Reset Password, Pengaturan Situs (WA Sekretariat dinamis), Edit/Urutkan Kategori                                           | P1-1, P1-2, P1-3, P1-5       | ✅ `0010`        |
| **Sprint 3 — Onboarding & Efisiensi Moderasi** | Alur pengajuan bengkel baru (`workshop_applications`), filter kategori & pagination _Semua Artikel_, wajib catatan tolak, indikator kualitas profil, badge antrean di `SiteHeader` | P1-4, P2-1, P2-2, P2-3, P2-4 | ✅ `0011`        |
| **Sprint 4 — Tata Kelola & Analitik**          | Tabel & tampilan `admin_audit_logs`, ekspor CSV data anggota, serta analitik interaksi                                                                                             | P3-1, P3-2                   | ✅ `0012`        |
