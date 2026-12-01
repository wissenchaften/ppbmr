# 03: Checklist Supabase Confirm Email, Redirect URLs, dan Resend SMTP di Panduan Deployment

**What to build:** Melengkapi dokumentasi deployment dengan panduan konfigurasi wajib konfirmasi email di Supabase Auth, daftar pola Redirect URLs untuk jalur verifikasi serta pemulihan sandi, dan penyiapan Custom SMTP **Resend** untuk produksi, disertai verifikasi akhir lint, typecheck, test, dan build.

**Blocked by:** 01: Layar Status Konfirmasi Email, Cooldown 60 Detik, dan Redirect Verifikasi, 02: Gerbang email_confirmed_at pada Trigger Profil dan Peran Admin Pertama

**Status:** resolved

- [x] Panduan deployment memuat langkah aktivasi *Confirm email* di Supabase Auth untuk environment Staging dan Production.
- [x] Panduan deployment mendokumentasikan pola Redirect URLs yang mengizinkan parameter query verifikasi dan pemulihan kata sandi.
- [x] Panduan deployment memuat checklist integrasi Custom SMTP **Resend** (verifikasi domain SPF/DKIM, alamat pengirim, dan kredensial SMTP di Supabase).
- [x] Seluruh gerbang verifikasi proyek (`npm run check` dan `npm run build`) lolos setelah perubahan terakhir.
