# Panduan Cepat Pemilik Bengkel — Portal PPBMR

Panduan ringkas ini disusun untuk pemilik/pengelola bengkel anggota **PPBMR** dalam mengelola profil bengkel, promo harian, serta menerbitkan artikel di portal **Bengkel Saya** (`/dashboard`).

---

## 1. Masuk, Aktivasi Akun & Pengajuan Bengkel (`/auth` & `/dashboard`)

Ada dua jalur untuk mulai mengelola bengkel Anda:

- **Jalur A — Akun Sudah Disiapkan Pengurus (Anggota Terdaftar)**
  1. Buka halaman **Masuk** (`/auth`).
  2. Masukkan **email anggota** dan **kata sandi awal** yang diberikan oleh pengurus/admin PPBMR _(hubungi admin PPBMR jika Anda belum menerima kredensial awal)_.
- **Jalur B — Daftar Mandiri (Email atau Google)**
  1. Buka halaman **Masuk** (`/auth`), pilih **Belum punya akun? Daftar** lalu isi **Nama**, **Email**, dan **Kata sandi** (minimal 6 karakter), atau klik **Lanjut dengan Google**.
  2. Jika mendaftar dengan email, cek kotak masuk email Anda untuk konfirmasi akun.
  3. Masuk lalu buka menu/halaman `/dashboard`:
     - Jika bengkel Anda **sudah terdaftar** di portal, hubungi Admin PPBMR dengan menyebutkan email akun Anda agar langsung ditautkan.
     - Jika bengkel Anda **belum terdaftar**, langsung isi **Formulir Pengajuan Bengkel Baru PPBMR** di `/dashboard` (nama bengkel, wilayah, alamat, nomor WhatsApp/telepon, dan link Google Maps + klik **Cek Titik**), lalu kirim pengajuan.
  4. Pantau status pengajuan (_Menunggu Persetujuan Admin_, _Disetujui_, atau _Ditolak_ beserta catatan admin) di halaman yang sama. Setelah disetujui, bengkel Anda otomatis aktif dan siap dikelola.

### Lupa atau Ingin Mengganti Kata Sandi?

- **Jika lupa kata sandi**: di halaman `/auth`, klik **Lupa kata sandi?**, masukkan email akun Anda, lalu buka tautan pemulihan yang dikirim ke email untuk mengatur kata sandi baru.
- **Jika sudah login**: buka `/dashboard` lalu gulir ke kartu **Keamanan Akun & Kata Sandi** di bagian bawah untuk memperbarui kata sandi akun Anda kapan saja (minimal 6 karakter).

---

## 2. Mengelola Profil Bengkel (`/dashboard` → Tab _Profil & Informasi Bengkel_)

Jika Anda mengelola lebih dari satu bengkel, gunakan pemilih **Pilih Bengkel** di bagian paling atas. Pantau bar **Tingkat Kelengkapan Profil Bengkel** hingga mencapai **100%**.

### A. Identitas, Lokasi Maps & AI Autofill

1. Isi **Nama Bengkel**, pilih **Wilayah Operasional**, dan lengkapi **Alamat Lengkap**.
2. Tempel **Link Google Maps / Google Bisnisku** (mendukung link pendek `maps.app.goo.gl`), lalu:
   - Klik **Deteksi Titik** untuk mengambil koordinat GPS (`lat`, `lng`) dan nama bisnis secara otomatis.
   - _(Opsional)_ Klik **Isi Otomatis (AI)** untuk mengisi draf nama, alamat, telepon, jam buka, layanan, benefit, cerita profil, dan kontak medsos dari Google Maps & website bengkel Anda.
   - Klik **Uji Titik Bisnis di Google Maps** untuk memastikan pin lokasi sudah tepat.
3. **Unggah Logo Bengkel**:
   - Klik atau seret file gambar **PNG, JPG, atau WebP** (maksimal **2 MB**, rasio kotak `1:1` disarankan).
   - Sistem otomatis mengompresi gambar ke format **WebP** ringan (`512×512`) tanpa menghilangkan transparansi.

### B. Layanan, Jam Operasional & Kontak

1. Isi **Jam Operasional** (bisa klik pilihan jadwal cepat yang tersedia) dan **Deskripsi Singkat / Slogan**.
2. Tambahkan **Layanan Unggulan** serta **Fasilitas & Keuntungan Pelanggan** dengan mengetik lalu tekan `Enter`, atau klik saran cepat populer.
3. Lengkapi **WhatsApp Bengkel** (cukup ketik nomor biasa seperti `0812...`, sistem otomatis mengubahnya menjadi link `wa.me` dan menyediakan tombol **Tes Chat WA**), telepon, website, Instagram, TikTok, YouTube, dan Facebook.

### C. Program Promo Spesial Hari Ini

1. Aktifkan sakelar **Status: Aktif** di kartu **Program Promo Spesial Hari Ini**.
2. Gunakan **Template Promo Cepat (1-Klik Isi)** atau tulis judul (ideal maks 60 karakter) dan detail syarat/ketentuan promo, lalu klik chip **Tambah Batas Waktu** jika perlu.
3. Periksa **Pratinjau Tampilan Spotlight Promo** dan **Simulasi Pesan yang Akan Diterima di WhatsApp Anda** sebelum menyimpan.

### D. Cerita & Narasi Profil Bengkel

1. Klik **Lihat Panduan Menulis** jika butuh inspirasi, atau pilih salah satu dari 3 **Template Bantuan Penulisan (1-Klik Isi Draf)** (_Sejarah & Nilai_, _Keahlian & Mesin_, _Fasilitas & Garansi_).
2. Rapikan tulisan di editor Markdown (mendukung Bold, Italic, Heading, Daftar Poin, Kutipan, serta tombol ikon video untuk menyisipkan **Video YouTube**), lalu cek hasilnya lewat tab **Pratinjau**.
3. Lengkapi **Profil Keanggotaan & Sertifikasi PPBMR** di bagian bawah kartu.
4. Klik tombol **Simpan Profil Bengkel** pada bilah bawah layar agar semua perubahan tersimpan.

---

## 3. Menulis & Mengelola Artikel (`/dashboard` → Tab _Artikel Bengkel_)

1. Buka tab **Artikel Bengkel**, lalu klik **Tulis Artikel Baru**.
2. Lengkapi form artikel:
   - **Judul Artikel** yang jelas dan informatif.
   - **Kategori Utama** _(wajib dipilih)_.
   - **Tags Terkait** _(opsional, maksimal 10 tag, tekan Enter setelah mengetik)_.
   - **Gambar Sampul / Banner** _(opsional, format PNG/JPG/WebP maksimal **5 MB**)_.
   - **Isi Konten Artikel** menggunakan toolbar pemformatan dan embed YouTube bila diperlukan.
3. Pilih aksi penyimpanan:
   - **Simpan sebagai Draf**: disimpan pribadi (`Draf`) untuk dilanjutkan nanti, belum dikirim ke admin.
   - **Kirim Artikel ke Admin**: masuk ke antrean moderasi (`Menunggu Review`) untuk ditinjau admin.

### Memahami Status Artikel & Aturan Edit/Hapus

- **Draf**: dapat diedit dan dihapus sendiri oleh pemilik bengkel.
- **Menunggu Review**: sedang ditinjau admin. Masih bisa diedit (mengirim ulang ke antrean), tetapi **tidak dapat dihapus sepihak** oleh pemilik.
- **Terbit**: sudah tayang (_Semua_ atau _Khusus Anggota_). Pengeditan oleh pemilik akan mengembalikan artikel ke status _Menunggu Review_ untuk ditinjau ulang; penghapusan hanya bisa dilakukan oleh admin.
- **Ditolak**: periksa kotak **Catatan Admin** pada kartu artikel, perbaiki tulisan lewat tombol **Edit**, lalu klik **Perbarui & Ajukan ke Admin** (atau hapus jika tidak jadi diajukan).

---

## 4. Pedoman Konten Agar Lolos Moderasi

- Gunakan bahasa Indonesia yang sopan, jelas, dan informatif (hindari klaim berlebihan yang menyesatkan).
- Pastikan judul, kategori, dan isi artikel relevan dengan edukasi otomotif, perawatan kendaraan, kegiatan bengkel, atau promo resmi bengkel Anda.
- Gunakan foto sampul/logo yang tajam, tidak pecah, dan tidak melanggar hak cipta pihak lain.
- Cantumkan syarat, ketentuan, dan masa berlaku promo secara transparan agar tidak menimbulkan salah paham dengan pelanggan.

---

## 5. FAQ Kendala Umum Pemilik Bengkel

**T: Link Google Maps pendek (`maps.app.goo.gl`) saya tidak langsung memunculkan koordinat?**  
J: Setelah menempel link pendek, klik tombol **Deteksi Titik** (atau klik di luar kolom input) agar server mengurai link tujuan dan mengambil koordinat bisnisnya.

**T: Saya klik "Simpan Profil Bengkel" tetapi tidak muncul di halaman publik?**  
J: Pastikan Anda telah menekan **Simpan Profil Bengkel** di bilah bawah hingga muncul notifikasi _"Profil bengkel berhasil diperbarui!"_, lalu klik **Lihat Halaman Publik** untuk mengecek hasilnya.

**T: Mengapa tombol Hapus tidak muncul di artikel saya yang sudah Terbit / Menunggu Review?**  
J: Sesuai aturan keamanan sistem, pemilik bengkel hanya dapat menghapus artikel berstatus **Draf** atau **Ditolak**. Jika artikel yang sudah terbit atau sedang direview perlu dihapus, silakan hubungi **Admin PPBMR**.

**T: Bagaimana cara mengganti kata sandi akun bengkel?**  
J: Jika sudah login, gunakan bagian **Keamanan Akun & Kata Sandi** di bagian bawah halaman `/dashboard`. Jika lupa kata sandi sebelum masuk, klik **Lupa kata sandi?** di halaman `/auth` untuk menerima tautan reset via email. _(Hubungi Admin PPBMR hanya jika email akun Anda tidak aktif/tidak bisa diakses)._
