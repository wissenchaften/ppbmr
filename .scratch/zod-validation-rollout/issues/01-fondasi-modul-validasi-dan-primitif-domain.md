# 01: Fondasi Modul Validasi & Primitif Domain

**What to build:** Menyediakan satu modul fondasi validasi dengan interface seragam (`{ ok: true, data } | { ok: false, message, fieldErrors }`) dan primitif domain yang teruji untuk UUID, URL HTTP/HTTPS aman, URL Google Maps resmi, nomor WhatsApp 8–15 digit, telepon lokal, slug, wilayah resmi direktori, dan batas koordinat bumi agar seluruh seam berikutnya berbagi aturan yang konsisten.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Helper validasi seragam mengembalikan `{ ok: true, data }` saat valid dan `{ ok: false, message, fieldErrors }` dengan pesan pertama berbahasa Indonesia saat gagal.
- [x] Primitif URL aman menolak skema non-HTTP (`javascript:`, `data:`, kredensial tertanam, dan host internal/privat), sedangkan primitif Google Maps hanya menerima domain resmi Google Maps.
- [x] Primitif kontak menormalisasi nomor WhatsApp menjadi tautan `https://wa.me/62...` dengan panjang 8–15 digit dan menolak input non-kosong yang tidak menghasilkan digit valid; telepon lokal menerima teks hingga 30 karakter dengan minimal 6 digit bila diisi.
- [x] Primitif koordinat memeriksa `Number.isFinite` serta rentang latitude `[-90, 90]` dan longitude `[-180, 180]`; primitif wilayah hanya menerima daftar wilayah resmi direktori; primitif slug menerima format lowercase alfanumerik dengan tanda hubung.
- [x] Uji unit pada boundary interface publik memverifikasi seluruh kasus valid, normalisasi, dan penolakan nilai ekstrem atau berbahaya, serta `npm run check` lolos.
