# 04: Validasi Seam Artikel, Moderasi Admin & Kategori Artikel

**What to build:** Memvalidasi alur penulisan dan pengajuan **Artikel** oleh **Pemilik Bengkel**, edit cepat dan moderasi **Artikel** oleh **Admin** (catatan penolakan wajib dan **Visibilitas Artikel** valid), serta pengelolaan kategori **Artikel** sebelum mutasi dikirim ke database dengan umpan balik error yang konsisten di antarmuka.

**Blocked by:** 01: Fondasi Modul Validasi & Primitif Domain

**Status:** ready-for-agent

- [ ] Formulir **Artikel** oleh **Pemilik Bengkel** memvalidasi aturan konsisten untuk status draf maupun pengajuan tinjauan: judul (3–160 karakter), kategori utama wajib UUID valid, isi konten (10–50.000 karakter), tag (maks. 10 item, masing-masing 1–40 karakter), serta URL gambar sampul opsional yang aman.
- [ ] Moderasi **Artikel** oleh **Admin** memvalidasi status tujuan (`pending | published | rejected`), mewajibkan **Visibilitas Artikel** (`public | members`) saat menerbitkan, dan mewajibkan catatan penolakan (5–1.000 karakter) saat menolak; edit cepat **Admin** memvalidasi judul, isi, dan UUID kategori (atau null).
- [ ] Manajemen kategori **Artikel** oleh **Admin** memvalidasi nama kategori (2–60 karakter), slug lowercase alfanumerik dengan tanda hubung, dan urutan tampil bilangan bulat `>= 0`.
- [ ] Seluruh formulir menampilkan pesan kesalahan melalui toast dan penanda error per-field tanpa memanggil mutasi database ketika validasi gagal.
- [ ] Uji unit schema artikel/moderasi/kategori serta uji interaksi komponen UI lolos, dan `npm run check` bersih.
