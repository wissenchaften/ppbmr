# SOP Panel Admin & Pengurus PPBMR

Panduan operasional ini ditujukan bagi pengurus/admin **PPBMR** dalam mengelola moderasi artikel, data bengkel, pengajuan anggota baru, kategori, penugasan pemilik, hak akses admin, pengaturan situs, hingga audit & analitik melalui halaman `/admin`.

---

## 1. Akses Panel Admin, Notifikasi Antrean & KPI

1. Masuk di `/auth` menggunakan akun yang memiliki peran **Admin PPBMR**, lalu buka menu **Admin** di navigasi atas.
2. Menu **Admin** pada header menampilkan **badge angka** secara otomatis jika masih ada artikel berstatus `Menunggu Review` (`pending`).
3. Di bagian atas halaman `/admin`, pantau **4 Kartu KPI Operasional**:
   - **Perlu Review**: jumlah artikel berstatus `pending` yang menunggu tindakan moderasi.
   - **Artikel Terbit**: jumlah artikel aktif (`published`).
   - **Bengkel Anggota**: total bengkel terdaftar serta jumlah bengkel yang sudah terhubung dengan akun pemilik.
   - **Kategori Aktif**: jumlah taksonomi kategori artikel yang tersedia.

---

## 2. SOP Moderasi Artikel (Tab _Review Artikel_ & _Semua Artikel_)

### A. Meninjau Antrean Artikel Baru (Tab _Review Artikel_)

Setiap artikel baru atau artikel yang diedit ulang oleh pemilik bengkel masuk ke tab **Review Artikel** (`status: pending`). Langkah moderasi:

1. Periksa judul, kategori, tag, gambar sampul, dan isi artikel. Klik **Pratinjau Penuh** untuk membaca artikel lengkap beserta embed video YouTube.
2. Jika ada salah ketik minor atau kategori kurang tepat, klik **Edit Ringan** di dalam modal pratinjau untuk langsung menyunting judul, kategori, atau isi artikel tanpa harus menolak.
3. Isi kolom **Catatan Revisi / Masukan** (kolom otomatis memuat catatan admin sebelumnya jika ada; **wajib diisi** bila Anda menolak artikel).
4. Pilih tindakan moderasi:
   - **Publish untuk Semua** (`status: published`, `visibility: public`): untuk tips perawatan umum, edukasi pelanggan, dan promo terbuka bagi masyarakat umum.
   - **Publish Anggota** (`status: published`, `visibility: members`): untuk artikel/informasi internal yang hanya boleh dibaca oleh sesama anggota PPBMR yang sudah login.
   - **Tolak** (`status: rejected`): wajib disertai alasan pada kolom catatan agar pemilik bengkel bisa langsung memperbaikinya.

### B. Mengelola Semua Artikel (Tab _Semua Artikel_)

- Gunakan pencarian (judul atau nama bengkel), dropdown filter **Kategori**, dropdown **Visibilitas** (`Semua`, `Publik`, `Khusus Anggota`), filter chip status (**Semua**, **Draf**, **Menunggu Review**, **Terbit**, **Ditolak**), serta navigasi **Pagination** (15 artikel per halaman).
- Klik **Pratinjau & Edit** untuk membaca utuh, melakukan **Edit Ringan**, atau mengambil keputusan moderasi.
- **Tarik Publikasi (Unpublish)**: tersedia pada artikel berstatus **Terbit** untuk menarik artikel kembali ke antrean review (`Menunggu Review`) dan otomatis mengosongkan tanggal terbit (`published_at`).
- **Hapus Permanen**: menghapus artikel dari database sekaligus menghapus berkas gambar sampulnya di Supabase Storage.

---

## 3. Kelola Bengkel & Pengajuan Anggota Baru (Tab _Kelola Bengkel_)

Tab **Kelola Bengkel** memiliki badge angka apabila terdapat pengajuan bengkel baru yang menunggu persetujuan, serta dua sub-tampilan di bagian atas:

### A. Sub-Tampilan _Daftar Bengkel_

- Gunakan pencarian atau filter chip (**Semua**, **Aktif di Direktori**, **Nonaktif**, **Data Belum Lengkap**).
- Setiap kartu menampilkan wilayah, status tampil, `sort_order`, serta indikator kualitas data (**Profil Utama Lengkap** atau daftar item yang masih kosong: `Logo`, `Link Maps`, `Kontak WA/Telp`).
- **Tambah Bengkel / Edit**: isi nama, slug URL otomatis/custom, wilayah, alamat, link Google Maps + tombol **Deteksi Titik** (atau isi `Latitude`/`Longitude`), telepon, WhatsApp, jam operasional, layanan, **Urutan Tampil (`sort_order`)**, dan sakelar **Tampilkan di Direktori Publik**.
- **Sakelar Tampil (Aktif/Nonaktif)**: sembunyikan sementara bengkel dari katalog publik (`/`) tanpa menghapus data dan riwayat artikelnya.
- **Hapus**: menghapus bengkel permanen dengan dialog konfirmasi `AlertDialog`.
- **Ekspor CSV**: unduh daftar bengkel sesuai filter aktif ke format `.csv` siap buka di Excel.

### B. Sub-Tampilan _Pengajuan Bengkel Baru_

- Menampilkan formulir pendaftaran bengkel yang diajukan oleh pengguna baru di `/dashboard`.
- Filter status pengajuan: **Menunggu Review**, **Disetujui**, **Ditolak**, atau **Semua**.
- Klik **Setujui & Aktifkan Bengkel** untuk otomatis membuat profil bengkel baru (lengkap dengan slug unik dan koordinat peta), menghubungkan akun pemohon sebagai pemilik, serta memberi peran `member`.
- Klik **Tolak Pengajuan** (wajib isi catatan alasan) bila data tidak valid atau bukan anggota resmi PPBMR.

---

## 4. Manajemen Kategori Artikel (Tab _Kategori Artikel_)

1. **Menambah Kategori Baru**: ketik nama kategori, periksa pratinjau slug URL otomatis, lalu klik **Tambah Kategori**.
2. **Mengedit Kategori**: klik ikon pensil pada kartu kategori untuk mengubah **Nama Kategori**, **Slug URL**, dan **Urutan Tampil (`sort_order`)**.
3. **Menghapus Kategori**: klik ikon tempat sampah. Kartu kategori dan dialog konfirmasi akan menampilkan jumlah artikel yang sedang memakai kategori tersebut.

---

## 5. Menugaskan & Melepas Pemilik Bengkel (Tab _Pemilik Bengkel_)

1. Pastikan pemilik bengkel sudah memiliki akun terdaftar di `/auth` (email atau Google OAuth).
2. Filter **Belum Ada Pemilik** atau cari nama bengkel/email, periksa info wilayah serta indikator kelengkapan profil bengkel.
3. Pilih atau ketik email pemilik (dilengkapi _auto-suggest_), lalu klik **Simpan**. Sistem otomatis memperbarui `owner_id` dan memberi peran `member`.
4. Klik **Lepas** untuk mencabut kepemilikan bengkel. Sistem otomatis mencabut peran `member` akun tersebut apabila ia tidak lagi memiliki bengkel lain.

---

## 6. Manajemen Pengguna & Hak Akses Admin (Tab _Pengguna & Akses_)

1. Lihat seluruh akun terdaftar (`profiles`), peran aktif (`Admin`, `Member`), dan bengkel yang dimiliki.
2. Gunakan filter (**Semua Akun**, **Admin**, **Pemilik / Member**, **Belum Terhubung**) dan kotak pencarian.
3. Klik **Jadikan Admin** atau **Cabut Admin** dengan dialog konfirmasi. Sistem menjaga agar hak admin terakhir tidak pernah bisa dicabut.

---

## 7. Pengaturan Organisasi (Tab _Pengaturan_)

- Atur **Nomor WhatsApp Sekretariat PPBMR** (otomatis dinormalisasi ke format `62...`) yang digunakan langsung oleh tombol **Hubungi Sekretariat** di halaman beranda (`/`), serta uji tautannya dengan tombol **Uji Tautan WA Sekretariat**.

---

## 8. Riwayat Aktivitas & Analitik (Tab _Riwayat & Analitik_)

1. **Analitik Interaksi Pengunjung**: pantau total **Kunjungan Profil**, **Klik WhatsApp**, **Klik Rute Maps**, **Pembaca Artikel**, serta daftar **5 Bengkel dengan Interaksi Terbanyak**.
2. **Riwayat Aktivitas Admin**: tinjau log audit otomatis untuk setiap tindakan moderasi/penghapusan artikel, perubahan pemilik/status/hapus bengkel, persetujuan/penolakan pengajuan bengkel, dan pemberian/pencabutan hak admin. Gunakan filter jenis aktivitas untuk penelusuran cepat.

---

## 9. Eskalasi Teknis ke Pengelola Supabase

Hampir seluruh tugas operasional kini sudah tersedia di `/admin`. Eskalasi ke pengelola teknis / Supabase Dashboard hanya diperlukan untuk:

- **Reset kata sandi paksa oleh admin** apabila pemilik bengkel tidak bisa mengakses email akunnya untuk menggunakan fitur mandiri **Lupa kata sandi?** di `/auth` (dilakukan lewat **Authentication → Users** di Supabase Dashboard).

---

## 10. Checklist Rutin Admin PPBMR

- Pantau badge antrean di menu **Admin** (`Header`) dan tab **Kelola Bengkel** untuk meninjau artikel maupun pengajuan bengkel baru.
- Pastikan setiap penolakan artikel atau pengajuan bengkel selalu disertai alasan yang jelas pada catatan admin.
- Gunakan filter **Data Belum Lengkap** di tab **Kelola Bengkel** secara berkala untuk mengingatkan anggota melengkapi logo, link Maps, dan kontak WA.
