# Panduan Deployment Developer (Urutan Eksekusi Lengkap)

Panduan praktis langkah demi langkah bagi developer untuk men-deploy aplikasi **PPBMR (Paguyuban Pengusaha Bengkel Mobil Malang Raya)** ke **Supabase Production** dan **Cloudflare Workers**.

Dokumen ini melengkapi referensi arsitektur di [DEPLOYMENT_CLOUDFLARE_WORKERS.md](./DEPLOYMENT_CLOUDFLARE_WORKERS.md) dengan urutan eksekusi kronologis yang sudah disesuaikan dengan kondisi aktual skrip migrasi, konfigurasi Wrangler, dan alur rilis aman repositori.

---

## Peta Urutan Eksekusi (End-to-End)

```mermaid
flowchart TD
  T0["Tahap 0: Pra-Syarat, Branch & Isolasi Env"] --> T1["Tahap 1: Domain, DNS Cloudflare & SSL"]
  T1 --> T2A["Tahap 2A: Buat Project Supabase Production"]
  T2A --> T2B["Tahap 2B: Jalankan Migrasi 0000 s/d 0007"]
  T2B --> T2C["Tahap 2C: Daftarkan Admin Pengurus Inti Pertama"]
  T2C --> T2D["Tahap 2D: Jalankan Migrasi 0008 s/d 0014"]
  T2D --> T2E["Tahap 2E: Audit Data Dummy, Verifikasi SQL & Backup"]
  T2E --> T3["Tahap 3: Google OAuth & Supabase URL Config"]
  T3 --> T4["Tahap 4: Uji Lokal & Deploy Preview (Free Tier)"]
  T4 --> T5["Tahap 5: Upgrade Workers Paid & Custom Domain"]
  T5 --> T6["Tahap 6: Build Env & Runtime Secrets Production"]
  T6 --> T7["Tahap 7: Deploy Production, Smoke Test & Restore .env"]
  T7 --> T8["Tahap 8: Hardening Keamanan, Caching, SEO & Tata Kelola"]
```

---

## Tahap 0: Pra-Syarat & Aturan Keselamatan Developer

Sebelum memulai deployment, pastikan aturan dasar berikut dipatuhi:

- [ ] **Pisahkan Environment Total**: Project Supabase **Dev/Staging** dan **Production** harus terpisah. Pekerjaan lokal (`npm run dev`, `npm run cf:dev`) dan `preview` **tidak boleh** mengarah ke database Production.
- [ ] **Pahami Pemisahan Build-Time vs Runtime Env** (lihat [.env.example](../.env.example), [client.ts](../src/integrations/supabase/client.ts), dan [auth-middleware.ts](../src/integrations/supabase/auth-middleware.ts)):
  - **Build-time** (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`): di-bake oleh Vite ke bundle browser saat `npm run build`.
  - **Runtime Worker Secrets** (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, dan opsional `LOVABLE_API_KEY`): dibaca `process.env` pada Cloudflare Worker saat request berjalan (diaktifkan oleh flag `nodejs_compat_populate_process_env` di [wrangler.jsonc](../wrangler.jsonc)).
- [ ] **Jangan Reuse Hasil Build Antar Environment**: Jangan pernah men-deploy ulang `.output/` bekas `preview` ke `production`. Selalu jalankan build ulang dengan `VITE_*` milik environment target.
- [ ] **Aturan Git Lovable (Append-Only)**: Karena repo terhubung ke Lovable, selalu gunakan commit baru pada branch yang sudah di-push. **Dilarang** `git push --force`, `rebase`, atau `amend` pada commit yang sudah ter-push.
- [ ] **Siapkan CLI & Kredensial**:
  - Node.js & dependensi terpasang (`npm install`).
  - Akun Cloudflare, Google Cloud Console, dan Supabase siap.

---

## Tahap 1: Pembelian Domain & Integrasi DNS Cloudflare

- [ ] **1.1 Beli Domain Resmi**
  - Daftarkan domain (mis. `ppbmr-malangraya.id` atau `ppbmr.or.id`) melalui registrar pilihan Anda, atau langsung Cloudflare Registrar untuk TLD global (`.com`).
  - *Catatan*: Domain `.or.id` / `.co.id` umumnya mensyaratkan dokumen legalitas organisasi (KTP pengurus, SK paguyuban/akta), sedangkan `.id` umumnya cukup KTP.
- [ ] **1.2 Daftarkan Domain ke Cloudflare**
  - Login ke [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Add a site / Onboard a domain** → masukkan domain → pilih paket **Free (\$0)** untuk DNS.
  - Catat 2 **Nameserver** yang diberikan Cloudflare.
- [ ] **1.3 Arahkan Nameserver & Aktifkan SSL Strict**
  - Di panel registrar domain, ganti **Nameserver** menjadi 2 nameserver dari Cloudflare.
  - Tunggu propagasi hingga status site di Cloudflare menjadi **Active**.
  - Buka **SSL/TLS → Overview** di Cloudflare, pilih mode **Full (strict)**.

---

## Tahap 2: Persiapan Supabase Production & Migrasi Database

> [!IMPORTANT]
> **Analisa Kritis Sebelum Eksekusi Tahap 2:**
> 1. **Konflik Admin Pertama vs Seed `0008`**: Trigger `on_auth_user_created` ([0000_migration.sql](../drizzle/migrations/0000_migration.sql)) otomatis mengangkat user **pertama** di `auth.users` menjadi `admin`. Di sisi lain, [0008_seed_ppbmr_members.sql](../drizzle/migrations/0008_seed_ppbmr_members.sql) langsung melakukan `INSERT INTO auth.users` untuk 27 anggota (dimulai dari `taufiq@ppbmr.com`). Jika `0000`–`0014` dijalankan langsung tanpa mendaftarkan pengurus inti lebih dulu, **`taufiq@ppbmr.com` akan otomatis menjadi admin**.
> 2. **Eksekusi Per File**: Jalankan migrasi **satu per satu secara berurutan** lewat Supabase SQL Editor (bukan digabung dalam 1 transaksi) karena file menyentuh schema `public`, `storage`, `auth`, dan `ALTER TYPE public.article_status ADD VALUE` di `0007`. Jangan jalankan `supabase db push` tanpa verifikasi karena [supabase/config.toml](../supabase/config.toml) saat ini masih mengarah ke project ID Dev/Staging (`twucecxrrkaatlbawhyg`) dan folder migrasi berada di `drizzle/migrations/`.
> 3. **Data Dummy & Password Seed**: `0000_migration.sql` menyisipkan 8 bengkel contoh (termasuk bengkel motor), dan `0008_seed_ppbmr_members.sql` memakai password sementara `'PPBMR2026!'` untuk 27 akun `@ppbmr.com`. Kedua hal ini harus diaudit sebelum go-live.

### 2.1 Buat Project Supabase Production
- [ ] Buat project Supabase baru khusus **Production** (pilih region **Singapore / `ap-southeast-1`**).
- [ ] Catat kredensial Production di password manager:
  - `SUPABASE_URL` (`https://<project-ref-prod>.supabase.co`)
  - `SUPABASE_PUBLISHABLE_KEY` (Anon/Publishable key)
  - Database password & connection string.

### 2.2 Jalankan Migrasi Tahap Awal (`0000` s/d `0007`)
Buka **Supabase Dashboard (Production) → SQL Editor**, lalu jalankan file-file berikut **satu per satu secara berurutan** (sesuai [meta/_journal.json](../drizzle/migrations/meta/_journal.json)):
- [ ] `0000_migration.sql` *(enum, tabel inti, RLS, trigger `guard_article_status` & `handle_new_user`, RPC `assign_workshop_owner`, 8 bengkel contoh)*
- [ ] `0001_workshop_maps_url.sql`
- [ ] `0002_workshop_sort_order_new_workshops.sql`
- [ ] `0003_workshop_socials_article_promo.sql`
- [ ] `0004_article_covers_storage.sql` *(bucket `article-covers` max 5 MB)*
- [ ] `0005_article_categories_tags_fts.sql`
- [ ] `0006_workshop_logos_storage.sql` *(bucket `workshop-logos` max 2 MB)*
- [ ] `0007_article_draft_and_owner_management.sql` *(status `draft` & update RLS delete artikel)*

### 2.3 Daftarkan Akun Admin Pengurus Inti Pertama (Wajib Sebelum `0008`)
- [ ] Di **Supabase Dashboard (Production) → Authentication → Users → Add user**, buat akun email untuk pengurus inti PPBMR (centang *Auto Confirm User*).
- [ ] Pastikan user tersebut tercatat di `public.user_roles` dengan `role = 'admin'` sebelum menjalankan `0008`.
- *(Alternatif jika `0008` sudah terlanjur dijalankan)*: Setelah pengurus inti terdaftar, jalankan koreksi di SQL Editor:
  ```sql
  -- Berikan role admin ke email pengurus inti resmi
  insert into public.user_roles (user_id, role)
  select id, 'admin'::public.app_role
  from public.profiles
  where lower(email) = lower('admin-resmi@domain-anda.id')
  on conflict do nothing;

  -- Cabut role admin jika sempat jatuh ke akun seed #1
  delete from public.user_roles ur
  using public.profiles p
  where ur.user_id = p.id
    and lower(p.email) = 'taufiq@ppbmr.com'
    and ur.role = 'admin';
  ```

### 2.4 Jalankan Migrasi Seed & Hardening (`0008` s/d `0016`)
Jalankan kembali **satu per satu secara berurutan** di SQL Editor:
- [ ] `0008_seed_ppbmr_members.sql` *(opsional bila ingin mengimpor 27 bengkel & akun anggota PPBMR; semua akun seed memakai password `'PPBMR2026!'`)*
- [ ] `0009_admin_security_and_integrity.sql` *(pengetatan RLS folder `storage.objects` & auto-revoke role `member` pada `assign_workshop_owner`)*
- [ ] `0010_admin_phase2_operations.sql` *(`workshops.is_active`, RPC `set_admin_role`, tabel `site_settings`)*
- [ ] `0011_admin_phase3_onboarding_and_moderation.sql` *(tabel `workshop_applications` & RPC `approve_workshop_application`)*
- [ ] `0012_admin_phase4_audit_and_analytics.sql` *(tabel & trigger `admin_audit_logs`, tabel `analytics_events`)*
- [ ] `0013_production_rls_and_indexes.sql` *(RLS `is_active = true` untuk publik, `secretariat_whatsapp` = `6285103472727`, indeks performa)*
- [ ] `0014_cascade_delete_workshop_applications.sql`
- [ ] `0015_fix_seeded_auth_users.sql` *(normalisasi token GoTrue & backfill `auth.identities` bila memakai seed `0008`)*
- [ ] `0016_confirm_email_profiles_gate.sql` *(menahan pembuatan `public.profiles` & bootstrap admin pertama hingga `email_confirmed_at` terisi)*

### 2.5 Audit Data Awal & Verifikasi SQL
- [ ] **Nonaktifkan 8 bengkel contoh dari `0000_migration.sql`** agar tidak tampil di direktori resmi Production:
  ```sql
  update public.workshops
  set is_active = false
  where slug in (
    'sumber-jaya-motor',
    'arjuna-auto-service',
    'dinoyo-motor-sport',
    'batu-sentosa-bengkel',
    'kepanjen-teknik',
    'singosari-oto-care',
    'sawojajar-jaya-motor',
    'lawang-garage'
  );
  ```
- [ ] **Verifikasi nomor WhatsApp Sekretariat** di `public.site_settings` (`key = 'secretariat_whatsapp'`), sesuaikan bila berbeda dari `6285103472727`.
- [ ] **Jalankan Query Verifikasi Database Production**:
  ```sql
  -- 1. Pastikan seluruh tabel utama terbentuk
  select table_name
  from information_schema.tables
  where table_schema = 'public'
  order by table_name;

  -- 2. Pastikan HANYA pengurus inti resmi yang memegang role admin
  select p.email, ur.role
  from public.user_roles ur
  join public.profiles p on p.id = ur.user_id
  where ur.role = 'admin';

  -- 3. Pastikan storage buckets & limit ukuran file sesuai
  select id, public, file_size_limit, allowed_mime_types
  from storage.buckets
  where id in ('article-covers', 'workshop-logos');

  -- 4. Pastikan RPC inti tersedia
  select proname
  from pg_proc
  where pronamespace = 'public'::regnamespace
    and proname in (
      'assign_workshop_owner',
      'set_admin_role',
      'approve_workshop_application',
      'guard_article_status',
      'has_role',
      'is_member'
    )
  order by proname;
  ```

### 2.6 Aktifkan Backup / Snapshot
- [ ] Pastikan **Scheduled Backups** di Supabase Production aktif (atau ambil manual snapshot) sebelum masuk ke tahap berikutnya dan sebelum menerapkan migrasi skema lanjutan.

---

## Tahap 3: Konfigurasi Google OAuth & Supabase URL Configuration

- [ ] **3.1 Google Cloud Console**
  - Buka **APIs & Services → OAuth consent screen** → lengkapi profil aplikasi → ubah status menjadi **Published / In Production** (bukan *Testing*, agar semua pemilik bengkel bisa login tanpa harus dimasukkan ke daftar *test users*).
  - Buka **Credentials → Create OAuth client ID (Web application)**:
    - **Authorized JavaScript origins**:
      - `https://domain-anda.id`
      - `https://www.domain-anda.id` *(jika dipakai)*
    - **Authorized redirect URIs**:
      - `https://<project-ref-prod>.supabase.co/auth/v1/callback`
  - Salin **Client ID** dan **Client Secret**.
- [ ] **3.2 Supabase Dashboard (Production) → Authentication**
  - **Providers → Email**: Pastikan opsi **Confirm email** dalam status **AKTIF (ON)** (wajib untuk environment Staging maupun Production agar setiap pendaftar baru memverifikasi email sebelum bisa login).
  - **Providers → Google**: Aktifkan dan isi **Client ID** serta **Client Secret**.
  - **URL Configuration**:
    - **Site URL**: `https://domain-anda.id`
    - **Redirect URLs**: Tambahkan pola wildcard agar parameter verifikasi (`/auth?verified=1`) dan pemulihan sandi (`/auth?mode=reset`) diizinkan:
      - `https://domain-anda.id/**`
      - `https://domain-anda.id/auth*`
      - `https://www.domain-anda.id/**` *(jika subdomain `www` digunakan)*
- [ ] **3.3 Custom SMTP dengan Resend (Wajib untuk Kuota Produksi)**
  - Mailer bawaan Supabase dibatasi ketat (~2 email/jam) dan rentan masuk folder Spam. Siapkan akun [Resend](https://resend.com/) dengan domain pengirim resmi:
    - Verifikasi domain pengirim pada dashboard Resend dengan menambahkan DNS record **SPF** dan **DKIM** di Cloudflare DNS.
    - Di **Supabase Dashboard → Authentication → SMTP Settings (Enable Custom SMTP)**:
      - **Sender email**: alamat domain terverifikasi (mis. `noreply@domain-anda.id`)
      - **Sender name**: `PPBMR Portal`
      - **Host**: `smtp.resend.com` | **Port**: `465` (atau `587`)
      - **Username**: `resend` | **Password**: API Key Resend
    - Uji daftar akun baru dari `/auth` dan pastikan email masuk ke kotak masuk, tombol kirim ulang cooldown 60 detik bekerja, dan tautan konfirmasi mengarah ke `/auth?verified=1`.

---

## Tahap 4 (Phase 1): Uji Lokal & Preview Deployment via Wrangler CLI (Free Tier — \$0/bln)

> Tujuan tahap ini adalah memvalidasi runtime Cloudflare Worker (`nodejs_compat`, bundle size < 3 MB gzipped, SSR, dan server function) menggunakan kredensial **Supabase Dev/Staging** sebelum menyentuh Production.

- [ ] **4.1 Pastikan `.env` Lokal Mengarah ke Dev/Staging**
  - Cek `.env` lokal berisi `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_URL`, dan `SUPABASE_PUBLISHABLE_KEY` milik **Dev/Staging**.
- [ ] **4.2 Login Wrangler & Jalankan Gerbang Verifikasi Lokal**
  ```powershell
  npx wrangler login
  npm run check
  npm run cf:dev
  ```
  - Pastikan `npm run check` (`tsc --noEmit && eslint . && vitest run`) keluar dengan exit code `0`.
  - Uji akses lokal dari `npm run cf:dev` untuk memastikan SSR dan Worker lokal berjalan tanpa error.
- [ ] **4.3 Set Runtime Secrets Environment `preview`**
  ```powershell
  npx wrangler secret put SUPABASE_URL --env preview
  npx wrangler secret put SUPABASE_PUBLISHABLE_KEY --env preview
  # Opsional jika ingin menguji tombol "Isi Otomatis AI" di preview:
  # npx wrangler secret put LOVABLE_API_KEY --env preview
  ```
  *(Isi dengan kredensial Supabase **Dev/Staging**)*.
- [ ] **4.4 Deploy ke Preview**
  ```powershell
  npm run deploy:preview
  ```
  - Catat URL preview yang dihasilkan, mis. `https://ppbmr-website.<subdomain-anda>.workers.dev`.
- [ ] **4.5 Daftarkan URL Preview di Supabase Auth (Project Dev/Staging)**
  - Tambahkan `https://ppbmr-website.<subdomain-anda>.workers.dev/**` dan `https://ppbmr-website.<subdomain-anda>.workers.dev/auth` ke **Redirect URLs** di project **Dev/Staging**.
- [ ] **4.6 Verifikasi Live Preview & Pantau Log**
  ```powershell
  npx wrangler tail --env preview
  ```
  - Uji fitur SSR, pencarian bengkel, login, dashboard, dan `resolveMapsLink` pada URL preview hingga bersih dari error.

---

## Tahap 5 (Phase 2): Upgrade Workers Paid (\$5/bln) & Custom Domain

- [ ] **5.1 Upgrade Plan di Dashboard Cloudflare**
  - Buka **Workers & Pages → Plans** → aktifkan **Workers Paid (\$5/bln)**.
  - Set **Spending Limit** (mis. \$10/bln) di menu billing Workers sebagai pengaman lonjakan trafik.
- [ ] **5.2 Aktifkan Custom Domain & Limits di [wrangler.jsonc](../wrangler.jsonc)**
  - Pada blok `env.production`, ubah `"workers_dev": false`, lalu aktifkan `routes` dan `limits`:
    ```jsonc
    "production": {
      "name": "ppbmr-website-prod",
      "workers_dev": false,
      "routes": [{ "pattern": "domain-anda.id", "custom_domain": true }],
      "limits": { "cpu_ms": 30000 },
      "vars": {
        "APP_ENV": "production"
      },
      "observability": {
        "enabled": true,
        "head_sampling_rate": 1
      }
    }
    ```
  - Commit perubahan [wrangler.jsonc](../wrangler.jsonc) dengan commit baru (append-only).

---

## Tahap 6: Set Build Env & Runtime Secrets Production

- [ ] **6.1 Set Runtime Secrets untuk Worker `production`**
  ```powershell
  npx wrangler secret put SUPABASE_URL --env production
  npx wrangler secret put SUPABASE_PUBLISHABLE_KEY --env production
  # Opsional jika fitur "Isi Otomatis AI" diaktifkan (src/lib/autofill.functions.ts):
  # npx wrangler secret put LOVABLE_API_KEY --env production
  ```
  *(Isi dengan kredensial Supabase **Production** dari Tahap 2)*.
- [ ] **6.2 Siapkan Build-Time Env Production di `.env`**
  - Ubah `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY` di `.env` lokal Anda agar menunjuk ke **Supabase Production** sesaat sebelum menjalankan deploy produksi pada Tahap 7.

---

## Tahap 7: Deployment Production, Smoke Test & Restore `.env`

- [ ] **7.1 Pastikan Branch `main` Bersih & Lulus Quality Gate**
  ```powershell
  git status
  npm run check
  ```
- [ ] **7.2 Eksekusi Deploy Production**
  ```powershell
  npm run deploy:prod
  ```
  *(Menjalankan `npm run build && wrangler deploy --env production`)*.
- [ ] **7.3 Kembalikan `.env` Lokal ke Dev/Staging (Wajib Segera!)**
  - Begitu `deploy:prod` selesai, kembalikan `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY` di `.env` lokal ke kredensial **Dev/Staging** agar sesi pengembangan berikutnya tidak menyentuh data produksi.
- [ ] **7.4 Pantau Live Log & Lakukan Smoke Test di `https://domain-anda.id`**
  Jalankan monitoring log di terminal terpisah:
  ```powershell
  npx wrangler tail --env production
  ```
  Uji seluruh checklist fungsional berikut:
  - [ ] `/` — Daftar bengkel tampil, bengkel contoh yang dinonaktifkan tidak muncul, filter wilayah/layanan dan mode GPS terdekat bekerja.
  - [ ] `/bengkel/$slug` — Embed peta Google Maps, tombol rute, dan tombol WhatsApp berfungsi.
  - [ ] `/artikel` & `/artikel/$id` — Artikel `published` + `public` tampil untuk tamu; artikel `members` hanya tampil setelah login anggota.
  - [ ] `/auth` — Login **Google OAuth** berhasil kembali ke `/dashboard`; uji juga login **email/password** (termasuk menguji kompatibilitas login akun hasil seed `0008` jika digunakan).
  - [ ] `/dashboard` — Simpan profil bengkel, uji `resolveMapsLink` (resolusi tautan Google Maps), upload logo ke bucket `workshop-logos`, buat artikel & upload cover ke `article-covers`, pastikan non-admin hanya menghasilkan status `draft`/`pending`.
  - [ ] `/admin` — Moderasi artikel (`published`/`rejected`), kelola kategori, `assign_workshop_owner`, audit log, dan pengaturan `site_settings`.

---

## Tahap 8: Hardening Keamanan, Caching, SEO & Tata Kelola Pasca Go-Live

- [ ] **8.1 Redirect `www` ↔ Apex Domain**
  - Tambahkan DNS record proxied untuk `www` di Cloudflare DNS dan buat **Redirect Rule (`301`)** dari `www.domain-anda.id` ke `domain-anda.id` (atau sebaliknya).
- [ ] **8.2 WAF & Rate Limiting**
  - Aktifkan Cloudflare WAF dan tambahkan Rate Limiting untuk `/auth*` dan `/_serverFn/*` guna melindungi endpoint login, `resolveMapsLink`, dan `autofillFromMaps` dari brute-force maupun scraping.
- [ ] **8.3 Caching Halaman Publik**
  - Pertimbangkan header `Cache-Control: public, s-maxage=300, stale-while-revalidate=3600` hanya untuk route publik (`/`, `/bengkel/$slug`, `/artikel`, `/artikel/$id`). Jangan pernah meng-cache `/dashboard` atau `/admin`.
- [ ] **8.4 SEO & Google Search Console**
  - Verifikasi [public/robots.txt](../public/robots.txt) mengizinkan crawling route publik.
  - Tambahkan `/sitemap.xml` dinamis untuk bengkel dan artikel bila diperlukan, lalu daftarkan domain di **Google Search Console**.
- [ ] **8.5 Tata Kelola Akun Awal (Keamanan Pasca Seed)**
  - Pastikan hanya pengurus inti yang memegang role `admin`.
  - Jika [0008_seed_ppbmr_members.sql](../drizzle/migrations/0008_seed_ppbmr_members.sql) dijalankan di Production, instruksikan seluruh pemilik bengkel untuk segera mengganti password sementara `'PPBMR2026!'` di `/dashboard` (atau lakukan reset/acak password bagi akun yang belum diklaim).

---

## Referensi Cepat: Rollback & Troubleshooting

### Prosedur Rollback Darurat
- **Bug pada kode aplikasi/Worker**:
  ```powershell
  npx wrangler rollback --env production
  ```
- **Masalah pada skema/data database**: Jangan pernah mengubah file migrasi `0000`–`0014` yang sudah berjalan. Buat file migrasi korektif baru (`0015_*.sql`), uji di Dev/Staging terlebih dahulu, ambil backup Production, lalu terapkan ke Production.

### Troubleshooting Ringkas
| Gejala | Penyebab Umum | Tindakan |
| :--- | :--- | :--- |
| Error `Missing Supabase environment variable(s): SUPABASE_URL...` di server function | Secret `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` belum diset pada `--env` terkait | Jalankan `npx wrangler secret put SUPABASE_URL --env production` & `SUPABASE_PUBLISHABLE_KEY --env production`, lalu `npm run deploy:prod`. |
| Website Production masih membaca data Dev/Staging | `.env` lokal saat `npm run build` masih berisi `VITE_*` milik Dev/Staging | Ubah `VITE_*` di `.env` ke Production → `npm run deploy:prod` → kembalikan `.env` ke Dev/Staging. |
| Login Google gagal atau redirect ke `localhost` / `*.workers.dev` | **Site URL** atau **Redirect URLs** di Supabase Auth Production belum mengarah ke custom domain | Perbarui URL Configuration di Supabase Dashboard Production sesuai Tahap 3.2. |
| Error Cloudflare `1102` (CPU Time Limit Exceeded) | Masih memakai Free Tier (limit 10 ms CPU) | Upgrade ke Workers Paid dan aktifkan `"limits": { "cpu_ms": 30000 }` di [wrangler.jsonc](../wrangler.jsonc). |
| Tombol *Isi Otomatis AI* error `"Layanan AI Autofill belum dikonfigurasi..."` | Secret `LOVABLE_API_KEY` belum diset di Worker | Set `npx wrangler secret put LOVABLE_API_KEY --env production` (atau sesuaikan provider di [autofill.functions.ts](../src/lib/autofill.functions.ts)). |
