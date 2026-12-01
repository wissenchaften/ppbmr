# PPBMR — Direktori Bengkel Mobil Malang Raya

Aplikasi web direktori resmi bengkel mobil anggota **PPBMR (Paguyuban Pengusaha Bengkel Mobil Malang Raya)**, lengkap dengan pencarian cerdas, peta lokasi & rute Google Maps, portal artikel edukasi/promo, dasbor pemilik bengkel, serta panel moderasi admin.

---

## Indeks Dokumentasi

| Dokumen                                                                | Target Pembaca                 | Isi Utama                                                                                                     |
| :--------------------------------------------------------------------- | :----------------------------- | :------------------------------------------------------------------------------------------------------------ |
| [Dokumentasi Lengkap Fitur](docs/DOKUMENTASI_FITUR.md)                 | Pengembang & Tim Teknis        | Arsitektur, tech stack, peta route, rincian seluruh fitur, skema database, RLS/trigger, dan pengujian         |
| [Audit & Roadmap Admin](docs/AUDIT_PENGELOLAAN_ADMIN.md)               | Pengembang & Pengurus Inti     | Analisis kekurangan pengelolaan admin (P0–P3), celah keamanan RLS/Storage, dan roadmap perbaikan              |
| [Panduan Pengguna & Pelanggan](docs/PANDUAN_USER.md)                   | Pengunjung / Pemilik Kendaraan | Cara mencari bengkel, mode terdekat GPS, klaim promo WhatsApp, baca artikel, dan FAQ                          |
| [Panduan Pemilik Bengkel](docs/PANDUAN_OWNER_BENGKEL.md)               | Pemilik / Anggota Bengkel      | Onboarding akun, kelola profil & AI Autofill Maps, upload logo, promo, tulis artikel, pedoman konten, dan FAQ |
| [SOP Admin & Pengurus](docs/SOP_ADMIN.md)                              | Admin / Pengurus PPBMR         | KPI, SOP moderasi artikel, manajemen kategori, penugasan pemilik bengkel, dan eskalasi teknis                 |
| [Deployment Cloudflare Workers](docs/DEPLOYMENT_CLOUDFLARE_WORKERS.md) | Pengembang & DevOps            | PRD & panduan 2 fase deployment Cloudflare Workers (Free Preview → Paid \$5 Production)                       |

---

## Tech Stack Ringkas

- **Frontend & SSR**: React 19, TanStack Start, TanStack Router, TanStack Query, Tailwind CSS v4, Radix UI
- **Backend & Database**: Supabase (PostgreSQL, Auth, RLS, Trigger, RPC, Storage)
- **Integrasi**: Keyless Google Maps Embed/Directions, Supabase OAuth (Google), AI Autofill profil bengkel (konfigurasi opsional)
- **Package Manager**: `npm` (`package-lock.json`)
- **Testing**: Vitest + Testing Library (`jsdom`)

---

## Perintah Pengembangan (`package.json`)

```bash
# Menjalankan server development
npm run dev

# Verifikasi menyeluruh (TypeScript + ESLint + Vitest)
npm run check

# Build produksi
npm run build

# Pratinjau hasil build
npm run preview
```

---

## Catatan Finalisasi & Deployment Produksi (Non-Lovable)

1. **Target Platform Deployment (Cloudflare Workers)**:
   - Konfigurasi deployment dikelola di `wrangler.jsonc` (`ppbmr-website` untuk Preview Free Tier dan `env.production` untuk Workers Paid \$5).
   - Panduan lengkap Phase 1 (Preview via Wrangler CLI) dan Phase 2 (Upgrade Paid \$5 + Custom Domain) tersedia di [Panduan Deployment Cloudflare Workers](docs/DEPLOYMENT_CLOUDFLARE_WORKERS.md).
   - Perintah cepat: `npx wrangler login` → `npx wrangler secret put SUPABASE_URL --env preview` & `SUPABASE_PUBLISHABLE_KEY --env preview` → `npm run deploy:preview`.
2. **Konfigurasi Google OAuth (Supabase Auth)**:
   - Autentikasi Google telah dimigrasikan ke `supabase.auth.signInWithOAuth({ provider: "google" })` di `src/routes/auth.tsx`.
   - Di Dashboard Supabase → **Authentication → Providers → Google**, aktifkan provider Google dengan Client ID & Client Secret dari Google Cloud Console.
   - Tambahkan Redirect URL produksi (`https://<domain-anda>/auth` dan `https://<domain-anda>`) di **Authentication → URL Configuration**.
3. **Konfigurasi AI Autofill (Opsional / Konfigurasi Nanti)**:
   - Endpoint `autofillFromMaps` di `src/lib/autofill.functions.ts` masih membaca `LOVABLE_API_KEY` (`ai.gateway.lovable.dev`). Jika `LOVABLE_API_KEY` belum diisi, tombol "Isi Otomatis AI" akan menampilkan pesan bahwa layanan belum dikonfigurasi, sementara `resolveMapsLink` (resolusi koordinat & nama tempat Google Maps) tetap berfungsi penuh tanpa AI.
   - Untuk mengaktifkan AI Autofill secara mandiri di luar Lovable, ganti pemanggilan fetch di `src/lib/autofill.functions.ts` agar memanggil Google Gemini API (`GEMINI_API_KEY`) atau penyedia LLM pilihan Anda.
4. **Database & Keamanan Produksi**:
   - Terapkan seluruh migrasi di `drizzle/migrations/` hingga `0013_production_rls_and_indexes.sql` ke database Supabase produksi (mengamankan RLS `workshops.is_active = true`, index performa, dan fallback WA Sekretariat `+62 851-0347-2727`).
   - Akun anggota hasil seed awal (`0008_seed_ppbmr_members.sql`) menggunakan password sementara `'PPBMR2026!'` — jadwalkan reset password atau instruksikan pemilik bengkel mengganti password melalui `/dashboard` setelah go-live.
   - Salin `.env.example` menjadi `.env` / environment secrets platform deployment Anda (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`).
