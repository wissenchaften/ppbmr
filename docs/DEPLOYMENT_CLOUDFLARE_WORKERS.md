# Panduan & PRD Deployment Cloudflare Workers (PPBMR)

Dokumen ini merupakan panduan teknis dan PRD operasional lengkap untuk men-deploy aplikasi **PPBMR (Paguyuban Pengusaha Bengkel Mobil Malang Raya)** ke **Cloudflare Workers** — mulai dari pembelian domain, konfigurasi DNS/SSL, penyiapan Supabase produksi, **Phase 1 Preview (Free Tier \$0/bln)**, **Phase 2 Production (Workers Paid \$5/bln)**, hingga verifikasi, rollback, dan troubleshooting.

---

## Ringkasan Arsitektur & Alur Release

- **Runtime & Bundler**: React 19 + TanStack Start + Nitro (`cloudflare-module` preset) via [vite.config.ts](../vite.config.ts) dan [wrangler.jsonc](../wrangler.jsonc).
- **Custom Server Entry**: [src/server.ts](../src/server.ts) membungkus handler SSR TanStack Start untuk menangkap error fatal maupun error `h3` yang tertelan, lalu mencatat log error agar terlihat di `wrangler tail`.
- **Static Assets**: Disajikan langsung melalui Cloudflare Worker Static Assets (`ASSETS` binding di `.output/public`) tanpa memakan CPU time Worker.
- **Database, Auth & Storage**: Supabase (PostgreSQL + RLS + Trigger/RPC + Google OAuth + Storage buckets `article-covers` dan `workshop-logos`).
- **Ukuran Bundle Server**: `.output/server/` ±3.06 MB raw / **0.67 MB gzipped** (memenuhi limit **3 MB compressed** Cloudflare Workers Free Tier).
- **Kompatibilitas Node Env di Workers**: [wrangler.jsonc](../wrangler.jsonc) mengaktifkan `nodejs_compat` dan `nodejs_compat_populate_process_env` sehingga `process.env` dapat membaca Worker secrets pada runtime.

```mermaid
flowchart LR
  A["1. Beli Domain & DNS Cloudflare"] --> B["2. Supabase Prod & Migrasi DB"]
  B --> C["3. Google OAuth & Redirect URL"]
  C --> D["4. Uji Lokal & Deploy Preview"]
  D --> E["5. Upgrade Workers Paid & Custom Domain"]
  E --> F["6. Build Env & Secrets Prod"]
  F --> G["7. Deploy Prod & Smoke Test"]
  G --> H["8. WAF, SEO & Monitoring"]
```

---

## Matriks Environment Variables & Secrets

Aplikasi memisahkan **build-time client env** (di-bake oleh Vite saat `npm run build`) dan **runtime Worker secrets** (dibaca server function & middleware auth saat request berjalan). Lihat referensi [.env.example](../.env.example).

| Variabel | Jenis & Waktu Inject | Dipakai Oleh | Wajib | Keterangan |
| :--- | :--- | :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | **Build-time** (`.env` / CI saat `vite build`) | [client.ts](../src/integrations/supabase/client.ts) | Ya | Di-bake ke bundle JS browser. Harus sesuai target environment (`preview` vs `production`). |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | **Build-time** (`.env` / CI saat `vite build`) | [client.ts](../src/integrations/supabase/client.ts) | Ya | Publishable / anon key Supabase target environment. |
| `SUPABASE_URL` | **Runtime Secret** (`wrangler secret put`) | [auth-middleware.ts](../src/integrations/supabase/auth-middleware.ts), [client.ts](../src/integrations/supabase/client.ts) (SSR fallback) | Ya | Dibaca `process.env` pada server function (`resolveMapsLink`, `autofillFromMaps`). |
| `SUPABASE_PUBLISHABLE_KEY` | **Runtime Secret** (`wrangler secret put`) | [auth-middleware.ts](../src/integrations/supabase/auth-middleware.ts), [client.ts](../src/integrations/supabase/client.ts) (SSR fallback) | Ya | Digunakan middleware untuk verifikasi JWT (`supabase.auth.getClaims`). |
| `LOVABLE_API_KEY` | **Runtime Secret** (`wrangler secret put`) | [autofill.functions.ts](../src/lib/autofill.functions.ts) | Opsional | Hanya untuk tombol *Isi Otomatis AI*. `resolveMapsLink` tetap berjalan normal tanpa key ini. |
| `LOVABLE_DB_MIGRATION_URL` | **Lokal / CI Migrasi** | [drizzle.config.ts](../drizzle.config.ts) | Opsional | Diperlukan hanya jika menjalankan migrasi lewat `drizzle-kit`; jangan disimpan di Worker. |
| `APP_ENV` | **Worker Var** (`wrangler.jsonc`) | Konfigurasi environment | Ya (otomatis) | Diset otomatis di [wrangler.jsonc](../wrangler.jsonc) (`preview` / `production`). |

> [!CAUTION]
> **Jangan pernah** me-redeploy hasil build `.output/` milik `preview` ke `production` tanpa menjalankan `vite build` ulang dengan `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY` produksi.

---

## Tahap 1: Pembelian Domain & Integrasi DNS Cloudflare

1. **Pilih & Beli Domain di Registrar**
   - Contoh untuk PPBMR: `ppbmr-malangraya.id` atau `ppbmr.or.id` melalui registrar pilihan Anda (atau langsung Cloudflare Registrar untuk TLD global seperti `.com`).
   - *Catatan domain `.id`*: Ekstensi seperti `.or.id` atau `.co.id` umumnya memerlukan dokumen legalitas registrar (KTP pengurus, SK paguyuban/akta), sedangkan `.id` umum biasanya cukup KTP.
2. **Tambahkan Domain ke Cloudflare (DNS Management)**
   - Login ke [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Add a site / Onboard a domain** → masukkan domain Anda → pilih paket **Free (\$0)** untuk layanan DNS.
   - Catat 2 **Nameserver** yang diberikan Cloudflare (mis. `ada.ns.cloudflare.com` & `bob.ns.cloudflare.com`).
3. **Arahkan Nameserver & Aktifkan SSL**
   - Di panel registrar tempat membeli domain, ubah **Nameserver** default menjadi 2 nameserver dari Cloudflare.
   - Tunggu propagasi DNS hingga status domain di Cloudflare berubah menjadi **Active**.
   - Buka **SSL/TLS → Overview** di Cloudflare, lalu pilih mode enkripsi **Full (strict)**.

---

## Tahap 2: Persiapan Supabase Production & Migrasi Database

> [!IMPORTANT]
> Pastikan **Dev/Staging** dan **Production** menggunakan project Supabase yang terpisah agar pengujian lokal/preview tidak mencemari atau merusak data bengkel & artikel produksi.

1. **Siapkan Project Supabase Production**
   - Buat project Supabase khusus Production, lalu catat `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, serta database connection string.
2. **Terapkan Seluruh Migrasi Database (`drizzle/migrations/`)**
   - Jalankan seluruh file migrasi SQL secara berurutan dari `0000_migration.sql` hingga migrasi terbaru di [drizzle/migrations/meta/_journal.json](../drizzle/migrations/meta/_journal.json) (termasuk `0016_confirm_email_profiles_gate.sql`) melalui Supabase SQL Editor, Supabase CLI, atau `drizzle-kit`.
   - Verifikasi hal berikut pada database produksi:
     - **RLS & Trigger**: Publikasi artikel non-admin dipaksa ke status `pending` oleh trigger database; tabel `workshops` hanya menampilkan `is_active = true` ke publik.
     - **RPC Admin**: Fungsi `assign_workshop_owner` dan fungsi moderasi admin tersedia.
     - **Storage Buckets**: Bucket `article-covers` dan `workshop-logos` terbentuk beserta policy aksesnya.
   - *Catatan Akun Seed (`0008_seed_ppbmr_members.sql`)*: Jika seed awal ikut dijalankan di produksi, seluruh akun anggota awal memakai password sementara `'PPBMR2026!'` — jadwalkan reset password atau instruksikan pemilik bengkel segera mengganti password di `/dashboard` setelah *go-live*.
   - *Catatan Admin Pertama*: User pertama yang mendaftar menjadi admin sistem; pastikan pengurus inti PPBMR mendaftar lebih dulu atau periksa role admin di database sebelum membuka pendaftaran publik.
3. **Aktifkan Backup / Snapshot Sebelum Go-Live**
   - Pastikan backup otomatis atau snapshot manual Supabase diambil sebelum deploy produksi maupun sebelum menerapkan migrasi skema lanjutan.

---

## Tahap 3: Konfigurasi Google OAuth & Supabase URL Configuration

1. **Google Cloud Console (OAuth 2.0)**
   - Pastikan **OAuth Consent Screen** berstatus **Published / Production** (bukan *Testing*, agar semua pemilik bengkel dan pengunjung bisa login tanpa daftar *test users*).
   - **Authorized redirect URIs** tetap mengarah ke endpoint callback Supabase:
     `https://<project-ref-prod>.supabase.co/auth/v1/callback`
   - Tambahkan `https://domain-anda.id` (dan `https://www.domain-anda.id` jika dipakai) pada **Authorized JavaScript origins**.
2. **Supabase Dashboard → Authentication**
   - **Providers → Email**: Aktifkan **Confirm email (ON)** di Staging dan Production agar akun baru wajib verifikasi email sebelum masuk.
   - **Providers → Google**: Aktifkan provider Google dengan **Client ID** dan **Client Secret** dari Google Cloud Console.
   - **URL Configuration**:
     - **Site URL**: `https://domain-anda.id`
     - **Redirect URLs**: Tambahkan pola yang mengizinkan query `/auth?verified=1` dan `/auth?mode=reset`:
       - `https://domain-anda.id/**`
       - `https://domain-anda.id/auth*`
       - `https://www.domain-anda.id/**` *(opsional jika subdomain `www` digunakan)*
3. **Custom SMTP dengan Resend (Produksi)**
   - Aktifkan **Custom SMTP** di **Supabase → Authentication → SMTP Settings** menggunakan Resend (`smtp.resend.com`, port `465`/`587`, username `resend`, password API key Resend, dan domain pengirim terverifikasi SPF/DKIM) agar pengiriman email konfirmasi & reset sandi tidak terkena limit ~2 email/jam bawaan Supabase.

---

## Tahap 4 (Phase 1): Uji Lokal & Preview Deployment via Wrangler CLI (Free Tier — \$0/bln)

### Batasan Free Tier

- **Requests**: 100.000 request / hari.
- **CPU Time**: maks **10 ms** CPU time per request (waktu tunggu jaringan `fetch` ke Supabase / Google Maps tidak dihitung sebagai CPU time).
- **Bundle Worker**: maks 3 MB compressed.

### Langkah Uji Lokal & Deploy Preview

1. **Login ke Cloudflare via Wrangler**:
   ```bash
   npx wrangler login
   ```
2. **Verifikasi Lokal (Mengarah ke Supabase Dev/Staging)**:
   Pastikan `.env` lokal berisi kredensial Supabase **Dev/Staging**, lalu jalankan gerbang verifikasi lengkap:
   ```bash
   npm run check
   npm run build
   npm run cf:dev
   ```
   - `npm run check` menjalankan `tsc --noEmit && npm run lint && vitest run`.
   - `npm run cf:dev` menjalankan `vite build && wrangler dev --env preview` untuk menguji runtime Cloudflare Worker secara lokal.
3. **Simpan Environment Secrets Preview di Cloudflare Worker (`ppbmr-website`)**:
   ```bash
   npx wrangler secret put SUPABASE_URL --env preview
   npx wrangler secret put SUPABASE_PUBLISHABLE_KEY --env preview
   ```
4. **Build & Deploy Preview**:
   ```bash
   npm run deploy:preview
   ```
   Wrangler akan menghasilkan URL preview, misalnya:
   `https://ppbmr-website.<subdomain-anda>.workers.dev`
5. **Daftarkan URL Preview di Supabase Auth (Project Dev/Staging)**:
   - Di **Supabase → Authentication → URL Configuration → Redirect URLs**, tambahkan `https://ppbmr-website.<subdomain-anda>.workers.dev/**` dan `https://ppbmr-website.<subdomain-anda>.workers.dev/auth`.
6. **Verifikasi Live Preview & Pantau Log**:
   ```bash
   npx wrangler tail --env preview
   ```

---

## Tahap 5 (Phase 2): Upgrade Plan ke Cloudflare Workers Paid (\$5/bln) & Custom Domain

### Kapan Harus Upgrade?

- Siap membuka akses publik dengan **custom domain** resmi (mis. `ppbmr-malangraya.id`).
- Trafik mendekati 100k req/hari, atau muncul error CPU limit (`1102`) akibat parsing SSR/bot crawler atau pemanggilan `autofillFromMaps`.
- Membutuhkan batas CPU longgar (30 detik – 5 menit) dan log observability penuh (`head_sampling_rate: 1`).

### Langkah Upgrade & Konfigurasi Custom Domain

1. **Upgrade Paket di Dashboard Cloudflare**:
   - Buka **Workers & Pages → Plans** → aktifkan **Workers Paid (\$5/bulan)** (mencakup 10 juta request/bln, 30 juta CPU ms/bln, egress bandwidth gratis \$0).
   - Aktifkan **Spending Limit** (mis. \$10/bln) di menu billing Workers sebagai pengaman lonjakan trafik.
2. **Aktifkan Custom Domain & Limits di [wrangler.jsonc](../wrangler.jsonc)**:
   Pada blok `env.production`, uncomment dan sesuaikan dengan domain produksi Anda:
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
   - `"workers_dev": false` mencegah subdomain `*.workers.dev` terindeks ganda oleh mesin pencari.
   - `"custom_domain": true` membuat Cloudflare otomatis men-provision DNS record dan sertifikat SSL untuk domain produksi.

---

## Tahap 6: Set Environment Variables & Secrets Production

1. **Siapkan Build-Time Env Production**:
   Pastikan `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY` pada `.env` (atau environment CI/CD) menunjuk ke **Supabase Production** sebelum menjalankan perintah deploy produksi.
2. **Set Runtime Secrets Environment Production**:
   ```bash
   npx wrangler secret put SUPABASE_URL --env production
   npx wrangler secret put SUPABASE_PUBLISHABLE_KEY --env production
   # Opsional jika fitur AI Autofill diaktifkan (src/lib/autofill.functions.ts):
   # npx wrangler secret put LOVABLE_API_KEY --env production
   ```
   *(Jika ingin memakai penyedia LLM mandiri di luar Lovable Gateway, sesuaikan `autofillFromMapsHandler` pada [src/lib/autofill.functions.ts](../src/lib/autofill.functions.ts)).*

---

## Tahap 7: Deployment Final, Smoke Test & Kesiapan Rollback

1. **Pastikan Branch Bersih & Sinkron (Catatan Git/Lovable)**:
   - Merge branch fitur yang sudah diverifikasi ke `main`.
   - Karena proyek terhubung ke Lovable, selalu gunakan commit baru (*append-only*) — **hindari** `git push --force`, `rebase`, atau `amend` pada commit yang sudah ter-push.
   - Jalankan kembali quality gate:
     ```bash
     npm run check
     ```
2. **Eksekusi Deploy Production**:
   ```bash
   npm run deploy:prod
   ```
   *(Menjalankan `npm run build && wrangler deploy --env production`).*
3. **Pantau Log Live & Lakukan Smoke Test di `https://domain-anda.id`**:
   Jalankan tail log di terminal terpisah selama pengujian:
   ```bash
   npx wrangler tail --env production
   ```
   Checklist verifikasi wajib:
   - [ ] Halaman utama `/`, pencarian bengkel, filter wilayah/layanan, dan mode terdekat GPS.
   - [ ] Embed peta & tombol rute Google Maps di `/bengkel/$slug`.
   - [ ] Daftar & detail artikel di `/artikel` dan `/artikel/$id`.
   - [ ] Login email/password dan Google OAuth di `/auth` berhasil kembali ke `/dashboard` tanpa error redirect.
   - [ ] Pemilik bengkel dapat menyimpan profil, menjalankan `resolveMapsLink` (resolusi tautan Google Maps), serta mengunggah logo/cover artikel ke Supabase Storage.
   - [ ] Panel `/admin` dapat melakukan moderasi artikel, kelola kategori, dan penugasan pemilik bengkel (`assign_workshop_owner`).
4. **Kembalikan `.env` Lokal ke Dev/Staging**:
   Setelah deploy dari mesin lokal selesai, segera kembalikan `.env` lokal ke kredensial **Supabase Dev/Staging** agar pekerjaan development berikutnya tidak menyentuh data produksi.
5. **Prosedur Rollback Cepat**:
   - Jika terjadi regresi kode Worker di produksi, segera kembalikan deployment Worker versi sebelumnya:
     ```bash
     npx wrangler rollback --env production
     ```
   - *Catatan*: Rollback Worker hanya mengembalikan kode aplikasi. Jika terdapat perubahan skema database yang bermasalah, buat migrasi SQL korektif baru (*forward compensating migration*) alih-alih mengedit file migrasi lama.

---

## Tahap 8: Hardening Keamanan, SEO & Operasional Pasca Go-Live

- **Redirect `www` ↔ Apex Domain**: Tambahkan DNS record proxied untuk `www` dan buat **Redirect Rule** di Cloudflare agar `www.domain-anda.id` dialihkan permanen (`301`) ke `domain-anda.id` (atau sebaliknya).
- **WAF & Rate Limiting**: Aktifkan **Cloudflare WAF / Rate Limiting** untuk melindungi endpoint `/auth*` dan `/_serverFn/*` dari brute-force maupun scraping agresif.
- **Caching Route Publik**: Pertimbangkan menambahkan header `Cache-Control: public, s-maxage=300, stale-while-revalidate=3600` pada route publik (`/`, `/bengkel/$slug`, `/artikel`, `/artikel/$id`).
- **SEO & Google Search Console**:
  - Periksa [public/robots.txt](../public/robots.txt) agar mengizinkan crawling halaman publik.
  - Tambahkan route `/sitemap.xml` untuk indexing dinamis halaman bengkel dan artikel, lalu daftarkan domain ke **Google Search Console**.
- **Tata Kelola Akun Awal**: Verifikasi akun pengurus inti sudah bertindak sebagai admin dan instruksikan pemilik bengkel hasil seed untuk segera mengganti password sementara `'PPBMR2026!'` melalui `/dashboard`.

---

## Troubleshooting Umum Deployment

| Gejala | Kemungkinan Penyebab | Solusi |
| :--- | :--- | :--- |
| Error `Missing Supabase environment variable(s): SUPABASE_URL...` pada server function | Secret Worker belum diisi untuk environment terkait, atau nama `--env` salah saat `secret put` | Jalankan `npx wrangler secret put SUPABASE_URL --env production` dan `SUPABASE_PUBLISHABLE_KEY --env production`, lalu `npm run deploy:prod`. |
| Klien masih terhubung ke database Dev/Staging setelah deploy production | `npm run build` berjalan dengan `.env` lokal yang masih memakai `VITE_SUPABASE_URL` staging | Perbarui `VITE_SUPABASE_URL` & `VITE_SUPABASE_PUBLISHABLE_KEY` ke production, lalu build & deploy ulang via `npm run deploy:prod`. |
| Login Google gagal atau diarahkan kembali ke `localhost` / URL preview | **Site URL** atau **Redirect URLs** di Supabase Authentication belum diperbarui ke custom domain produksi | Perbarui **Site URL** (`https://domain-anda.id`) dan **Redirect URLs** (`https://domain-anda.id/**`) di Supabase Dashboard. |
| Error Cloudflare Worker `1102` (CPU Time Limit Exceeded) | Masih memakai Free Tier (limit CPU 10 ms) saat beban SSR / crawler tinggi | Upgrade ke **Workers Paid (\$5/bln)** dan aktifkan `"limits": { "cpu_ms": 30000 }` di [wrangler.jsonc](../wrangler.jsonc). |
| Tombol *Isi Otomatis AI* menampilkan `"Layanan AI Autofill belum dikonfigurasi pada server ini."` | Secret `LOVABLE_API_KEY` belum diset di Worker | Tambahkan secret `LOVABLE_API_KEY` (atau ubah provider AI di [src/lib/autofill.functions.ts](../src/lib/autofill.functions.ts)); `resolveMapsLink` tetap berfungsi tanpa AI key. |
| Perubahan skema / kolom tidak ditemukan setelah deploy | Migrasi di `drizzle/migrations/` belum dijalankan di Supabase Production | Terapkan seluruh migrasi secara berurutan hingga migrasi terbaru sebelum deploy Worker yang memakainya. |
