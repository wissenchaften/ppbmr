# 02: Validasi Seam Autofill Google Maps & Respons AI Gateway

**What to build:** Memastikan alur resolusi tautan Google Maps dan autofill profil **Bengkel** berbasis AI memvalidasi seluruh input pengguna, koordinat fallback hasil penguraian HTML, tautan hasil scraping, serta respons JSON dari gateway AI dengan sanitasi parsial per-field sehingga satu field AI yang meleset tidak mematahkan keseluruhan autofill dan pesan kesalahan tampil jelas di UI.

**Blocked by:** 01: Fondasi Modul Validasi & Primitif Domain

**Status:** resolved

- [x] Validator server function resolusi tautan Maps membersihkan spasi (trim), membatasi panjang maksimal 2000 karakter, memvalidasi domain resmi Google Maps di level schema, dan memastikan koordinat fallback HTML memenuhi rentang `[-90, 90]` dan `[-180, 180]` yang finite.
- [x] Validator server function autofill memvalidasi tautan Google Maps resmi serta memvalidasi field website opsional sebagai URL HTTP/HTTPS eksternal yang aman.
- [x] Penguraian respons AI gateway dan JSON argumen tool call dibungkus parser aman dengan sanitasi parsial per-field: field valid (nama, alamat, telepon, jam, layanan, benefit, profil organisasi, deskripsi, artikel profil, judul/teks promo) dipertahankan, sedangkan field bertipe salah atau melewati batas panjang dibuang tanpa melempar error runtime.
- [x] Tautan media sosial dan website hasil scraping HTML divalidasi aman sebelum dikembalikan ke klien.
- [x] UI pemanggil autofill/resolusi Maps pada dasbor **Pemilik Bengkel**, manajemen **Bengkel Admin**, dan **Pengajuan Bengkel** menampilkan pesan kesalahan validasi yang informatif alih-alih selalu menelan detail error validasi.
- [x] Uji boundary (termasuk mock respons gateway AI dengan JSON terpotong dan tipe field campuran) serta `npm run check` dan `npm run build` lolos.

## Comments

- Seluruh uji boundary baru (`schemas-autofill.test.ts`, `autofill-handlers.test.ts`, `autofill-ui-errors.test.tsx`), `npm run check` (`tsc --noEmit`, `eslint .`, 20/20 file / 142/142 uji Vitest), dan `npm run build` lolos penuh setelah perbaikan `eslint.config.js` dan penstabilan waktu pada `index-page.test.tsx`.
