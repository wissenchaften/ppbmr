# Panduan & PRD Deployment Cloudflare Workers (PPBMR)

Dokumen ini merangkum arsitektur dan langkah operasional deployment aplikasi **PPBMR** ke **Cloudflare Workers** dalam dua fase: **Phase 1 Preview (Free Tier \$0/bln)** dan **Phase 2 Production Upgrade (Workers Paid \$5/bln)**.

---

## Ringkasan Arsitektur

- **Runtime**: TanStack Start + Nitro (`cloudflare-module` preset) via [vite.config.ts](../vite.config.ts) & [wrangler.jsonc](../wrangler.jsonc).
- **Static Assets**: Disajikan langsung melalui Cloudflare Worker Static Assets (`ASSETS` binding di `.output/public`) tanpa memakan CPU time Worker.
- **Database, Auth & Storage**: Supabase (PostgreSQL + RLS + Google OAuth + Storage buckets).
- **Ukuran Bundle Server**: `.output/server/` ±3.06 MB raw / **0.67 MB gzipped** (memenuhi limit **3 MB compressed** Cloudflare Workers Free Tier).

---

## Phase 1: Preview Deployment via Wrangler CLI (Free Tier — \$0/bln)

### Batasan Free Tier

- **Requests**: 100.000 request / hari.
- **CPU Time**: maks **10 ms** CPU time per request (waktu tunggu `fetch` ke Supabase / Google Maps tidak dihitung CPU time).
- **Bundle Worker**: maks 3 MB compressed.

### Langkah Deploy Pertama Kali

1. **Login ke Cloudflare via Wrangler**:
   ```bash
   npx wrangler login
   ```
2. **Simpan Environment Secrets di Cloudflare Worker (`ppbmr-website`)**:
   Pastikan nilai sama dengan `.env` / Supabase project Anda:
   ```bash
   npx wrangler secret put SUPABASE_URL --env preview
   npx wrangler secret put SUPABASE_PUBLISHABLE_KEY --env preview
   ```
3. **Pastikan `.env` lokal memiliki variabel build klien**:
   `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY` di-inject saat `vite build`.
4. **Build & Deploy Preview**:
   ```bash
   npm run deploy:preview
   ```
   Wrangler akan menampilkan URL preview, misalnya:
   `https://ppbmr-website.<subdomain-anda>.workers.dev`
5. **Daftarkan URL Preview di Supabase & Google Cloud**:
   - **Supabase → Authentication → URL Configuration → Redirect URLs**: tambahkan `https://ppbmr-website.<subdomain-anda>.workers.dev/**` dan `https://ppbmr-website.<subdomain-anda>.workers.dev/auth`.
   - **Google Cloud Console (OAuth)**: tidak perlu ubah Redirect URI karena callback tetap menuju `https://<project-ref>.supabase.co/auth/v1/callback`, cukup tambahkan domain preview ke _Authorized JavaScript origins_ bila diperlukan.

### Uji Lokal Sebelum Deploy

```bash
npm run cf:dev
```

---

## Phase 2: Upgrade Plan ke Cloudflare Workers Paid (\$5/bln — Production)

### Kapan Harus Upgrade?

- Siap membuka akses publik dengan **custom domain** resmi (mis. `ppbmr-malangraya.id`).
- Trafik mendekati 100k req/hari, atau muncul error CPU limit (`1102`) akibat parsing SSR/bot crawler atau penggunaan AI Autofill.
- Membutuhkan batas CPU longgar (30 detik – 5 menit) dan log observability penuh.

### Langkah Upgrade & Hardening Produksi

1. **Upgrade Paket di Dashboard Cloudflare**:
   - Buka **Workers & Pages → Plans** → aktifkan **Workers Paid (\$5/bulan)** (mencakup 10 juta request/bln, 30 juta CPU ms/bln, egress bandwidth gratis \$0).
   - Aktifkan **Spending Limit** (mis. \$10/bln) di menu billing Workers sebagai pengaman lonjakan trafik.
2. **Aktifkan Custom Domain & Limits di [wrangler.jsonc](../wrangler.jsonc)**:
   Pada blok `env.production`:
   - Set `"workers_dev": false` agar domain `*.workers.dev` tidak terindeks ganda.
   - Tambahkan `"routes": [{ "pattern": "domain-anda.id", "custom_domain": true }]`.
   - Tambahkan `"limits": { "cpu_ms": 30000 }`.
3. **Set Secrets Environment Production & Deploy**:
   ```bash
   npx wrangler secret put SUPABASE_URL --env production
   npx wrangler secret put SUPABASE_PUBLISHABLE_KEY --env production
   # Opsional jika AI Autofill diaktifkan:
   # npx wrangler secret put LOVABLE_API_KEY --env production
   npm run deploy:prod
   ```
4. **Optimasi Lanjutan Fase 2**:
   - Tambahkan `Cache-Control: public, s-maxage=300, stale-while-revalidate=3600` pada route publik (`/`, `/bengkel/$slug`, `/artikel`, `/artikel/$id`).
   - Tambahkan route `/sitemap.xml` untuk SEO Google Search Console.
   - Aktifkan **Cloudflare WAF / Rate Limiting** untuk `/auth*` dan `/_serverFn/*`.
   - Perbarui **Site URL** dan **Redirect URLs** di Supabase Authentication ke custom domain produksi final.
