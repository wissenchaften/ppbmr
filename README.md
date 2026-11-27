# PPBMR — Direktori Bengkel Mobil Malang Raya

Aplikasi web direktori resmi bengkel mobil anggota **PPBMR (Paguyuban Pengusaha Bengkel Mobil Malang Raya)**, lengkap dengan pencarian cerdas, peta lokasi & rute Google Maps, portal artikel edukasi/promo, dasbor pemilik bengkel, serta panel moderasi admin.

---

## Indeks Dokumentasi

| Dokumen                                                  | Target Pembaca                 | Isi Utama                                                                                                     |
| :------------------------------------------------------- | :----------------------------- | :------------------------------------------------------------------------------------------------------------ |
| [Dokumentasi Lengkap Fitur](docs/DOKUMENTASI_FITUR.md)   | Pengembang & Tim Teknis        | Arsitektur, tech stack, peta route, rincian seluruh fitur, skema database, RLS/trigger, dan pengujian         |
| [Audit & Roadmap Admin](docs/AUDIT_PENGELOLAAN_ADMIN.md) | Pengembang & Pengurus Inti     | Analisis kekurangan pengelolaan admin (P0–P3), celah keamanan RLS/Storage, dan roadmap perbaikan              |
| [Audit & Roadmap Admin](docs/AUDIT_PENGELOLAAN_ADMIN.md) | Pengembang & Pengurus Inti     | Analisis kekurangan pengelolaan admin (P0–P3), celah keamanan RLS/Storage, dan roadmap perbaikan              |
| [Panduan Pengguna & Pelanggan](docs/PANDUAN_USER.md)     | Pengunjung / Pemilik Kendaraan | Cara mencari bengkel, mode terdekat GPS, klaim promo WhatsApp, baca artikel, dan FAQ                          |
| [Panduan Pemilik Bengkel](docs/PANDUAN_OWNER_BENGKEL.md) | Pemilik / Anggota Bengkel      | Onboarding akun, kelola profil & AI Autofill Maps, upload logo, promo, tulis artikel, pedoman konten, dan FAQ |
| [SOP Admin & Pengurus](docs/SOP_ADMIN.md)                | Admin / Pengurus PPBMR         | KPI, SOP moderasi artikel, manajemen kategori, penugasan pemilik bengkel, dan eskalasi teknis                 |

---

## Tech Stack Ringkas

- **Frontend & SSR**: React 19, TanStack Start, TanStack Router, TanStack Query, Tailwind CSS v4, Radix UI
- **Backend & Database**: Supabase (PostgreSQL, Auth, RLS, Trigger, RPC, Storage)
- **Integrasi**: Keyless Google Maps Embed/Directions, Lovable Cloud Auth (Google OAuth), Lovable AI Gateway (`google/gemini-2.5-flash`) untuk AI Autofill profil bengkel
- **Testing**: Vitest + Testing Library (`jsdom`)

---

## Perintah Pengembangan (`package.json`)

```bash
# Menjalankan server development
npm run dev

# Build produksi
npm run build

# Pratinjau hasil build
npm run preview

# Menjalankan unit test (Vitest)
npm test

# Linting & formatting
npm run lint
npm run format
```
