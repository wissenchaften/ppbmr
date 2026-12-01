# 03: Validasi Seam Profil Bengkel, Pengajuan Bengkel & Tautan Publik

**What to build:** Menerapkan validasi *strict fail-fast* pada seluruh formulir pengelolaan **Bengkel** (oleh **Pemilik Bengkel** maupun **Admin**) dan **Pengajuan Bengkel**, memblokir URI non-HTTP berbahaya pada normalizer media sosial dan helper tautan Google Maps publik, mewajibkan judul promo saat toggle promo aktif, serta menampilkan umpan balik error yang jelas pada formulir sebelum mutasi dikirim ke database.

**Blocked by:** 01: Fondasi Modul Validasi & Primitif Domain

**Status:** ready-for-agent

- [ ] Simpan profil **Bengkel** oleh **Pemilik Bengkel** menolak nama atau alamat kosong dengan pesan error berbahasa Indonesia (menghapus fallback diam-diam ke nilai lama) dan menampilkan toast serta penanda error per-field.
- [ ] Simpan profil **Bengkel** (Pemilik & **Admin**) serta **Pengajuan Bengkel** memvalidasi wilayah resmi direktori, rentang panjang seluruh field teks, jumlah & panjang chip layanan/benefit (maks. 25 item, 60 karakter/item), rentang koordinat, bilangan bulat `sort_order`, dan mewajibkan `promo_title` (2–100 karakter) saat promo aktif.
- [ ] Normalizer website dan media sosial (Instagram, TikTok, YouTube, Facebook) serta WhatsApp (8–15 digit, tanpa mengubah input cacat menjadi null diam-diam) menolak nilai yang gagal validasi URL aman atau domain platform terkait.
- [ ] Helper tautan Google Maps publik (`businessMapsUrl` dan `getSafeGoogleMapsUrl`) memastikan hanya protokol `http:`/`https:` (dan domain Google Maps resmi untuk tautan profil terverifikasi) yang pernah dikembalikan ke atribut tautan UI.
- [ ] Uji unit schema, helper tautan Maps, dan interaksi formulir UI (memastikan mutasi Supabase tidak dipanggil saat input tidak valid dan terpanggil dengan payload bersih saat valid) serta `npm run check` lolos.
