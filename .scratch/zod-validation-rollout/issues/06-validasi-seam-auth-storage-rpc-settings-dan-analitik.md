# 06: Validasi Seam Autentikasi, Upload Media, RPC Admin, Pengaturan Situs & Analitik

**What to build:** Melengkapi validasi sisi klien untuk seluruh boundary operasional tersisa: alur autentikasi dan kata sandi, parameter upload & hapus media storage, tiga RPC **Admin**, pengaturan WhatsApp sekretariat, serta pengiriman peristiwa analitik agar data cacat dicegah sebelum menyentuh layanan eksternal maupun database.

**Blocked by:** 01: Fondasi Modul Validasi & Primitif Domain

**Status:** ready-for-agent

- [ ] Formulir masuk, daftar (nama 2–100 karakter, email trim & valid), lupa kata sandi, atur ulang kata sandi, dan ubah kata sandi (6–128 karakter + kecocokan konfirmasi) divalidasi dengan pesan error berbahasa Indonesia sebelum memanggil Supabase Auth.
- [ ] Upload gambar sampul **Artikel** dan logo **Bengkel** memvalidasi UUID folder (`userId`/`workshopId`), batas ukuran berkas, tipe MIME, dan whitelist ekstensi berkas (`jpg`, `jpeg`, `png`, `webp`); penghapusan sampul memvalidasi URL HTTP/HTTPS storage yang sah sebelum memanggil remove.
- [ ] Pemanggilan tiga RPC **Admin** memvalidasi parameter terlebih dahulu: persetujuan **Pengajuan Bengkel** (UUID + koordinat finite dalam rentang), penugasan **Pemilik Bengkel** (UUID **Bengkel** + email valid atau string kosong), dan pengaturan peran **Admin** (UUID pengguna + boolean).
- [ ] Pengaturan situs memvalidasi nomor WhatsApp sekretariat sesuai aturan 8–15 digit, dan pengiriman peristiwa analitik memvalidasi jenis peristiwa serta mewajibkan minimal satu UUID (**Bengkel** atau **Artikel**) sebelum dikirim ke database.
- [ ] Uji unit untuk seluruh schema, storage, dan analitik serta uji interaksi yang relevan lolos, dan `npm run check` bersih.
