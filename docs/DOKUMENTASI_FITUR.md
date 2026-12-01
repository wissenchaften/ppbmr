# Dokumentasi Lengkap Fitur — Direktori Bengkel Mobil PPBMR

Dokumen ini merangkum seluruh fitur, arsitektur aplikasi, halaman, komponen, skema database, keamanan, serta pengujian yang terimplementasi pada aplikasi **PPBMR — Direktori Bengkel Malang Raya**.

---

## 1. Gambaran Umum & Tech Stack

**PPBMR (Paguyuban Pengusaha Bengkel Mobil Malang Raya)** adalah aplikasi web direktori bengkel resmi, portal artikel edukasi/promo otomotif, dasbor mandiri pemilik bengkel, serta panel administrasi paguyuban.

### Teknologi Utama (`package.json`)

| Lapisan                     | Teknologi                                                                                                                                      |
| :-------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------- |
| **Framework & Routing**     | React 19, TanStack Start (`@tanstack/react-start`), TanStack Router (`@tanstack/react-router`, file-based routing)                             |
| **State & Data Fetching**   | TanStack Query (`@tanstack/react-query`)                                                                                                       |
| **Server & Bundler**        | Vite, Nitro, TypeScript                                                                                                                        |
| **UI & Styling**            | Tailwind CSS v4 (`src/styles.css`), Radix UI primitives (`src/components/ui/*`), Lucide React, React Icons (`react-icons/fa6`), Sonner (toast) |
| **Backend & Database**      | Supabase (`@supabase/supabase-js`) — PostgreSQL, Supabase Auth, Row Level Security (RLS), RPC, Storage                                         |
| **OAuth & AI Gateway**      | `@lovable.dev/cloud-auth-js` (Google OAuth), Lovable AI Gateway (`google/gemini-2.5-flash`)                                                    |
| **Testing & Kualitas Kode** | Vitest (`vitest.config.ts`), Testing Library (`jsdom`), ESLint, Prettier                                                                       |

### Arah Desain (`DESIGN.md` & `src/styles.css`)

- **Design Dial**: `ENERGY 2 / RHYTHM 2 / MOTION 1`
- **Tipografi**: `Archivo` (Display/Heading) dan `Plus Jakarta Sans` (Body/UI)
- **Palet Token Warna Utama**:
  - `primary` (`oklch(0.45 0.17 262)`): Deep Indigo / biru identitas utama & navigasi
  - `primary-deep` (`oklch(0.3 0.12 262)`): Panel peta & kontras gelap
  - `signal` (`oklch(0.58 0.22 27)`): Oranye otomotif khusus untuk CTA, promo, dan aksen penting
  - `secondary`, `background`, `muted`: Latar bersih ramah baca di luar ruangan

---

## 2. Peta Halaman & Routing (`src/routes/`)

Aplikasi menggunakan _file-based routing_ TanStack Start dengan layout akar di [`src/routes/__root.tsx`](../src/routes/__root.tsx):

| URL / Route      | File Sumber                    | Akses                   | Fungsi Utama                                                                                                                 |
| :--------------- | :----------------------------- | :---------------------- | :--------------------------------------------------------------------------------------------------------------------------- |
| `/`              | `src/routes/index.tsx`         | Publik                  | Beranda, direktori bengkel, pencarian cerdas, filter wilayah/layanan/promo, peta sticky, artikel terbaru, CTA gabung PPBMR   |
| `/bengkel/$slug` | `src/routes/bengkel.$slug.tsx` | Publik                  | Profil lengkap bengkel: banner promo, layanan, benefit, cerita profil Markdown, artikel bengkel, peta & rute, kontak, medsos |
| `/artikel`       | `src/routes/artikel.index.tsx` | Publik & Anggota        | Feed artikel terbit dengan pencarian teks, filter kategori, filter tag, dan penanda konten khusus anggota                    |
| `/artikel/$id`   | `src/routes/artikel.$id.tsx`   | Publik / Anggota        | Halaman baca artikel lengkap dengan Markdown renderer, embed YouTube, kategori, dan topik/tag terkait                        |
| `/auth`          | `src/routes/auth.tsx`          | Publik                  | Login email/password, alias username admin, registrasi akun baru, dan login Google OAuth                                     |
| `/dashboard`     | `src/routes/dashboard.tsx`     | Pemilik Bengkel / Admin | Dasbor _"Bengkel Saya"_ untuk mengelola profil bengkel (termasuk AI Autofill & upload logo) dan mengelola/menulis artikel    |
| `/admin`         | `src/routes/admin.tsx`         | Khusus Admin            | Panel Admin PPBMR: KPI, moderasi artikel, kelola seluruh artikel, manajemen kategori, dan penugasan pemilik bengkel          |

### Shell Global, Header & Error Handling

- **Header Navigasi (`src/components/SiteHeader.tsx`)**:
  - Menampilkan logo PPBMR (`/logo-ppbmr.png`), tautan navigasi sesuai peran (`Daftar Bengkel`, `Artikel`, `Bengkel Saya` jika `isMember`, `Admin` jika `isAdmin`).
  - Menu dropdown akun desktop (avatar inisial, badge peran, pintasan _Kelola Bengkel Saya_, _Tulis Artikel Baru_, _Panel Admin PPBMR_, dan logout).
  - Drawer navigasi mobile (`Sheet`) dan dialog konfirmasi keluar akun (`AlertDialog`).
- **Root Layout & Middleware (`src/routes/__root.tsx`, `src/start.ts`, `src/server.ts`)**:
  - Menyediakan `QueryClientProvider`, `AuthProvider`, `Toaster`, halaman 404 (`NotFoundComponent`), serta `ErrorComponent` yang terhubung ke pelaporan error.
  - Server entry dilengkapi `errorMiddleware`, `csrfMiddleware` untuk proteksi `serverFn`, serta `normalizeCatastrophicSsrResponse`.

---

## 3. Rekap Lengkap Fitur Aplikasi

### 3.1. Direktori Bengkel & Pencarian (`src/routes/index.tsx`, `src/lib/index-helpers.ts`)

1. **Hero Section & Pilar Kepercayaan**
   - Menampilkan badge paguyuban resmi, jumlah total bengkel terdaftar secara dinamis (`workshops.length`), 3 pilar kepercayaan (_Terverifikasi Resmi_, _Teknisi Berpengalaman_, _Rute & Kontak Cepat_), serta logo emblem PPBMR.
2. **Pencarian Cerdas Multi-Token (`parseSearchQuery`, `matchesWorkshopSearch`)**
   - Mencari secara simultan pada kolom `name`, `address`, `area`, `services`, dan `description` dengan logika **multi-token AND**.
   - **Stopword Kategori** (`"bengkel"`, `"mobil"`): mengetik kata umum tersebut tidak menyembunyikan hasil, dan kata tambahan setelahnya tetap digunakan untuk menyaring bengkel.
   - **Deteksi Niat Terdekat** (`"terdekat"`, `"dekat"`): mengetik kata kunci seperti `"bengkel ac terdekat"` otomatis memicu deteksi lokasi pengguna (Geolocation API) dan mengurutkan bengkel dari jarak terdekat.
3. **Geolokasi & Pengurutan Jarak (`calculateDistanceKm`, `formatDistance`)**
   - Tombol ikon lokasi (`LocateFixed`) di kotak pencarian maupun tombol _"Terdekat dari Saya"_ pada bar wilayah.
   - Menghitung jarak garis lurus menggunakan rumus **Haversine** (`calculateDistanceKm`) dan menampilkan badge jarak pada kartu bengkel serta panel peta (dalam meter jika `< 1 km`, atau km dengan 1 desimal jika `>= 1 km`).
4. **Filter Wilayah Operasional (`AREAS`)**
   - Tersedia 12 pilihan: `Semua`, `Kota Malang`, `Kabupaten Malang`, `Kota Batu`, `Mojokerto`, `Lamongan`, `Jombang`, `Blitar`, `Pasuruan`, `Sidoarjo`, `Tuban`, dan `Jawa Timur Lainnya`.
   - Setiap tombol wilayah menampilkan jumlah bengkel secara real-time (`areaCounts`), mendukung _horizontal drag-to-scroll_ dan tombol panah geser kiri/kanan di desktop.
5. **Filter Layanan Populer (`POPULAR_SERVICES`) & Filter Promo**
   - 13 chip layanan populer (seperti _Ganti Oli_, _Tune Up_, _Servis AC_, _Kaki-kaki_, _Spooring & Balancing_, _Overhaul Mesin_, _Cat & Body Repair_, _Emergency 24 Jam_, _Transmisi Matic_, dll.) dengan _drag-to-scroll_ dan panah geser.
   - Tombol toggle _"Ada Promo Spesial"_ dengan penghitung jumlah bengkel yang memiliki `promo_title` aktif (`promoCount`).
   - Tersedia ringkasan filter aktif dan tombol _"Reset Semua Filter"_.
6. **Kartu Bengkel & Pagination**
   - Menampilkan **10 bengkel per halaman** (`PAGE_SIZE = 10`) dengan navigasi halaman (Sebelumnya, angka halaman dengan _ellipsis_, Selanjutnya) dan auto-scroll ke atas direktori saat berganti halaman.
   - Setiap kartu menampilkan: banner promo hari ini (jika aktif), logo/inisial (`WorkshopLogo`), badge _Terverifikasi PPBMR_, badge jarak (jika lokasi aktif), alamat, telepon, jam buka, maksimal 4 chip layanan (`+N lainnya` jika lebih dari 4), tombol _Chat WhatsApp_ (`buildWhatsAppUrl`), menu _Rute Google Maps_ (`DirectionsMenu`), dan tautan ke profil lengkap.
7. **Peta Lokasi Sticky & Mode List/Map Mobile**
   - **Desktop**: Panel kanan bersifat _sticky_ dan otomatis menampilkan embed Google Maps keyless (`embedUrl` di `src/lib/maps.ts`) sesuai bengkel yang di-hover/dipilih, lengkap dengan `DirectionsMenu` dan tautan profil.
   - **Mobile (`< lg`)**: Tombol melayang di bagian bawah layar untuk beralih antara tampilan **Daftar** dan **Lihat Peta**.
8. **Section Konten Tambahan di Beranda**
   - **Kabar & Tips Otomotif Terbaru**: Menampilkan maksimal 3 artikel publik terbaru dengan sampul, kategori, tanggal, cuplikan bebas simbol Markdown (`stripMarkdownExcerpt`), dan nama bengkel penulis.
   - **Mengapa Memilih Bengkel PPBMR & Statistik**: 3 kartu nilai asosiasi serta 4 statistik direktori.
   - **Banner CTA Keanggotaan PPBMR**: Tombol _Hubungi Sekretariat_ (WhatsApp) dan _Login Pemilik Bengkel_ (`/auth`).

---

### 3.2. Halaman Detail Profil Bengkel (`src/routes/bengkel.$slug.tsx`)

1. **Header Profil & Aksi Cepat**
   - Breadcrumb navigasi (`Beranda > Direktori Bengkel > Nama Bengkel`).
   - Logo bengkel (`WorkshopLogo`), badge wilayah, badge _Anggota Resmi PPBMR_, alamat, dan jam operasional.
   - Tombol cepat desktop: **Chat WhatsApp** (dengan pesan pembuka otomatis), **Buka Rute** (`DirectionsMenu`), dan **Bagikan** (menyalin URL profil ke clipboard).
2. **Spotlight Banner Promo Spesial**
   - Tampil otomatis di bagian atas konten jika `promo_title` terisi.
   - Tombol **Klaim Promo via WhatsApp** menghasilkan tautan `wa.me` dengan draf pesan yang mencantumkan nama bengkel dan judul promo.
3. **Konten Utama Profil**
   - **Layanan & Spesialisasi**: daftar chip keahlian bengkel (`services`).
   - **Keunggulan & Benefit Bengkel**: daftar fasilitas dan jaminan layanan (`benefits`).
   - **Tentang Bengkel & Cerita Profil**: menampilkan `description` pembuka (jika berbeda) serta narasi lengkap `profile_article` (fallback ke `organization_profile` / `description`) melalui komponen `MarkdownView` (mendukung heading, daftar, kutipan, dan embed video YouTube).
   - **Artikel & Tips dari Bengkel Ini**: menampilkan artikel berstatus `published` milik bengkel tersebut (artikel `members` tampil otomatis jika pengguna yang login merupakan anggota/admin).
4. **Sidebar Sticky, Peta & Navigasi Arah (`src/components/DirectionsMenu.tsx`, `src/lib/maps.ts`)**
   - Peta Google Maps keyless embed.
   - `DirectionsMenu` menyediakan hingga 3 opsi:
     1. _Dari lokasi saya saat ini_ (meminta koordinat GPS browser lalu membuka rute Google Maps).
     2. _Tentukan titik awal sendiri_ (membuka Google Maps Directions ke nama/alamat/koordinat bengkel).
     3. _Buka Profil Bisnis di Maps_ (muncul jika `maps_url` tersedia).
   - Kartu **Kontak & Operasional** (link telepon `tel:`, jam buka, tombol WhatsApp).
   - Kartu **Saluran Media Sosial** (`src/components/SocialLinks.tsx`): Instagram, Facebook, YouTube, TikTok, WhatsApp, dan Website.
   - **Mobile Sticky Bottom Action Bar** (`< 1024px`) untuk tombol _Chat WhatsApp_ dan _Petunjuk Arah_.

---

### 3.3. Portal Artikel Edukasi & Promo (`src/routes/artikel.index.tsx`, `src/routes/artikel.$id.tsx`)

1. **Feed Artikel (`/artikel`)**
   - **Pencarian**: input pencarian yang tersinkronisasi dengan parameter URL `?q=` (debounce 300ms), mencocokkan kata kunci pada judul, isi artikel, nama bengkel, dan daftar `tags`.
   - **Filter Kategori**: pill kategori horizontal dari tabel `article_categories` yang tersinkronisasi dengan parameter URL `?category=<slug>`.
   - **Tag Interaktif**: klik `#tag` pada kartu artikel langsung memfilter artikel berdasarkan tag tersebut.
   - **Kontrol Visibilitas Anggota**: artikel dengan `visibility = 'members'` menampilkan badge gembok **Anggota** dan hanya dikembalikan oleh database bagi pengguna terverifikasi (`is_member`).
2. **Halaman Baca Artikel (`/artikel/$id`)**
   - Header berisi info bengkel penulis (tautan ke profil bengkel), tanggal terbit lokal Indonesia, dan tautan kategori.
   - Gambar sampul (`cover_url`), status artikel (jika dibaca penulis/admin sebelum terbit), dan isi artikel via `MarkdownView`.
   - **Markdown & Embed YouTube (`src/components/MarkdownView.tsx`, `src/lib/youtube.ts`)**:
     - Mendukung `#`, `##`, `###`, `**bold**`, `*italic*`, tautan `[label](https://...)` / `wa.me/...`, daftar bullet (`-` / `*`), daftar bernomor (`1.`), dan _blockquote_ (`>`).
     - Mendukung embed video YouTube via sintaks `@[youtube](URL)` atau URL YouTube standalone (watch, shortlink `youtu.be`, `shorts`, `embed`) menggunakan domain ramah privasi `youtube-nocookie.com`.
   - Bagian **Topik Terkait**: menampilkan tag artikel yang dapat diklik untuk membuka `/artikel?q=<tag>`.

---

### 3.4. Autentikasi & Manajemen Sesi (`src/routes/auth.tsx`, `src/lib/auth.tsx`)

1. **Metode Masuk, Daftar & Pemulihan Akun**
   - **Email & Kata Sandi**: login menggunakan `supabase.auth.signInWithPassword`, termasuk dukungan alias username `"pbmr malang raya"` yang dipetakan ke `admin@ppbmr-malangraya.id`.
   - **Registrasi Akun**: `supabase.auth.signUp` dengan nama lengkap (`full_name`) dan email konfirmasi.
   - **Lupa & Atur Ulang Kata Sandi**: tautan _Lupa kata sandi?_ mengirim email pemulihan (`resetPasswordForEmail`) menuju `/auth?mode=reset` serta mendukung event `PASSWORD_RECOVERY` untuk memperbarui kata sandi (`updateUser`).
   - **Google OAuth**: tombol _Lanjut dengan Google_ melalui `lovable.auth.signInWithOAuth("google")`.
2. **Auth Context (`AuthProvider`)**
   - Memantau perubahan sesi via `supabase.auth.onAuthStateChange` dan `getSession()`.
   - Mengambil peran dari tabel `user_roles` serta mengecek kepemilikan di tabel `workshops` untuk menghasilkan status `isAdmin` dan `isMember`.

---

### 3.5. Dasbor Pemilik Bengkel (`src/routes/dashboard.tsx`)

Halaman `/dashboard` hanya dapat diakses oleh pengguna yang sudah login.

- **Pengguna Belum Terhubung Bengkel (`WorkshopApplicationPanel`)**: menampilkan riwayat pengajuan bengkel dan **Formulir Pengajuan Bengkel Baru PPBMR** (`workshop_applications`) lengkap dengan pengecekan koordinat Google Maps.
- **Pemilik Bengkel Terhubung**: jika mengelola lebih dari satu bengkel, tersedia **Workshop Switcher** di bagian atas, serta bagian **Keamanan Akun & Kata Sandi** di bagian bawah halaman untuk memperbarui kata sandi secara mandiri.

#### Tab 1: Profil & Informasi Bengkel (`ProfileForm`)

1. **Indikator Kelengkapan Profil**
   - Menghitung persentase kelengkapan dari 8 komponen utama (_Nama Bengkel_, _Alamat Lengkap_, _Logo Bengkel_, _Titik Lokasi Maps_, _Layanan Unggulan_, _Nomor WhatsApp_, _Jam Operasional_, _Deskripsi Slogan_) dan menampilkan saran bagian yang masih kosong.
2. **Integrasi Google Maps & AI Autofill (`src/lib/autofill.functions.ts`)**
   - **Deteksi Titik (`resolveMapsLink`)**: Server function terautentikasi untuk mengurai link Google Maps (termasuk shortlink `maps.app.goo.gl`) dan mengekstrak `resolvedUrl`, `lat`, `lng`, `placeName`, dan `placeId` tanpa memakan kuota AI.
   - **Isi Otomatis AI (`autofillFromMaps`)**: Server function yang membuka link Google Maps, mencari dan membaca konten website resmi bengkel, mengekstrak tautan media sosial (`instagram`, `facebook`, `youtube`, `tiktok`, `whatsapp`), lalu meminta model `google/gemini-2.5-flash` mengisi field profil (nama, alamat, telepon, jam buka, layanan, benefit, profil organisasi, deskripsi, cerita profil, dan promo).
3. **Upload & Kompresi Logo Bengkel (`src/components/WorkshopLogoUploader.tsx`, `src/lib/imageCompression.ts`, `src/lib/storage.ts`)**
   - Mendukung drag-and-drop atau pilih file (`PNG`, `JPG`, `WebP`, maksimal **2 MB**).
   - Otomatis dikompresi di sisi klien menggunakan HTML5 Canvas menjadi **WebP maksimal 512×512 px** (`quality: 0.85`) dengan mempertahankan transparansi, menampilkan persentase penghematan ukuran, dan diunggah ke bucket `workshop-logos`.
4. **Identitas, Layanan, Benefit & Kontak**
   - Pemilihan 11 wilayah operasional, preset cepat jam operasional (`HOURS_PRESETS`), dan komponen `ChipInput` (`src/components/ChipInput.tsx`) dengan daftar saran populer untuk layanan (`POPULAR_SERVICES`) dan fasilitas/benefit (`POPULAR_BENEFITS`).
   - Normalisasi otomatis untuk input WhatsApp (`08...` / `62...` → `https://wa.me/...` + tombol _Tes Chat WA_), Website, Instagram, TikTok, YouTube, dan Facebook.
5. **Program Promo Spesial Hari Ini**
   - Switch aktif/nonaktif promo.
   - 5 **Template Promo Cepat 1-Klik** (`PROMO_PRESETS`: Ganti Oli + Filter, Tune Up Hemat, Servis AC Dingin, Cek Rem & Kaki-Kaki, Paket Liburan/Mudik).
   - Helper chip ketentuan batas waktu promo (`PROMO_VALIDITY_CHIPS`).
   - **Live Preview Spotlight Banner 1:1** sesuai tampilan halaman publik.
   - **Simulasi Pesan Masuk WhatsApp** beserta tombol salin teks pesan.
6. **Cerita & Narasi Profil Bengkel**
   - Panduan menulis yang dapat dibuka/tutup (`WRITING_TIPS`).
   - 3 **Template Bantuan Penulisan 1-Klik** (`STORY_TEMPLATES`: _Sejarah & Nilai_, _Keahlian & Mesin_, _Fasilitas & Garansi_) dilengkapi dialog konfirmasi untuk **Ganti Seluruh Teks** atau **Sisipkan di Bawah**.
   - Editor menggunakan `MarkdownEditor` (`src/components/MarkdownEditor.tsx`) dengan toolbar Bold, Italic, H2, H3, Bullet List, Numbered List, Quote, Popover Sisipkan Video YouTube, tab Tulis/Pratinjau, serta penghitung karakter & kata.
   - Kolom khusus _Profil Keanggotaan & Sertifikasi PPBMR_ (`organization_profile`).
   - _Sticky Bottom Action Bar_ untuk menyimpan perubahan atau membuka pratinjau halaman publik.

#### Tab 2: Artikel Bengkel (`ArticleSection`)

1. **Daftar Artikel Saya (`sub="list"`)**
   - Filter status (`Semua`, `Draf`, `Menunggu Review`, `Terbit`, `Ditolak`) dengan jumlah masing-masing.
   - Menampilkan sampul, kategori, tag, serta kotak _Catatan Admin_ (`admin_note`) jika admin memberikan masukan atau alasan penolakan.
   - Pemilik dapat **mengedit** artikel pada status apa pun dan **menghapus** artikel berstatus `draft` atau `rejected` (beserta berkas sampul di Supabase Storage). Artikel berstatus `pending` atau `published` dikunci dari penghapusan sepihak oleh pemilik.
2. **Form Tulis / Edit Artikel (`sub="write"`)**
   - Input judul, pilihan kategori wajib dari `article_categories`, `TagInput` (`src/components/TagInput.tsx`, maksimal 10 tag, otomatis _lowercase_ tanpa `#`), `ImageUploader` (`src/components/ImageUploader.tsx`, drag-and-drop JPG/PNG/WebP maks **5 MB** ke bucket `article-covers`), dan `MarkdownEditor`.
   - Dua opsi penyimpanan: **Simpan sebagai Draf** (`draft`) atau **Kirim Artikel ke Admin** (`pending`).

---

### 3.6. Panel Admin PPBMR (`src/routes/admin.tsx`)

Halaman `/admin` hanya dapat diakses oleh pengguna dengan peran `admin`. Menu **Admin** di `SiteHeader` menampilkan badge jumlah antrean artikel `pending`, dan tab **Kelola Bengkel** menampilkan badge pengajuan bengkel baru yang menunggu tinjauan.

1. **Ringkasan KPI Operasional**
   - 4 kartu metrik di bagian atas: _Perlu Review_ (`pending`), _Artikel Terbit_ (`published`), _Bengkel Anggota_ (total & jumlah yang sudah terhubung pemilik), dan _Kategori Aktif_.
2. **Tab Review Artikel**
   - Menampilkan antrean artikel berstatus `pending` dalam tata letak 2 kolom (detail artikel di kiri, panel aksi moderasi di kanan).
   - Mendukung modal **Pratinjau Penuh** (`MarkdownView`) dengan fitur **Edit Ringan** langsung oleh admin, kolom _Catatan Revisi/Masukan_ (otomatis memuat catatan sebelumnya dan wajib diisi saat menolak), serta tombol moderasi:
     - **Publish untuk Semua** (`status: 'published'`, `visibility: 'public'`)
     - **Publish Anggota** (`status: 'published'`, `visibility: 'members'`)
     - **Tolak** (`status: 'rejected'`)
3. **Tab Semua Artikel**
   - Pencarian judul artikel/nama bengkel, dropdown filter **Kategori** & **Visibilitas**, filter chip per status (`all`, `draft`, `pending`, `published`, `rejected`), serta **Pagination** (15 artikel per halaman).
   - Mendukung _Pratinjau & Edit_ (**Edit Ringan**), tautan ke halaman publik artikel terbit, **Tarik Publikasi (Unpublish)** untuk mengembalikan artikel terbit ke status `pending` (mereset `published_at`), dan **Hapus Permanen** (menghapus baris database sekaligus file cover di Storage).
4. **Tab Kelola Bengkel (`WorkshopManagement` & `WorkshopApplications`)**
   - **Daftar Bengkel**: tambah bengkel baru, edit profil/koordinat (`resolveMapsLink`), atur `sort_order`, sakelar aktif/nonaktif (`is_active`), filter **Data Belum Lengkap** + indikator kualitas (`Logo`, `Link Maps`, `Kontak WA/Telp`), hapus bengkel, dan **Ekspor CSV** (`buildWorkshopsCsv`).
   - **Pengajuan Bengkel Baru**: meninjau pengajuan dari `/dashboard`, menyetujui lewat RPC `approve_workshop_application` (membuat bengkel + menghubungkan pemilik + memberi role `member`), atau menolak dengan catatan wajib.
5. **Tab Kategori Artikel (`CategoryManagement`)**
   - Menambah kategori baru dengan generator slug otomatis, **Edit Kategori** (nama, slug, `sort_order`), serta menghapus kategori dengan info jumlah artikel terdampak.
6. **Tab Pemilik Bengkel (`Owners`)**
   - Pencarian nama bengkel/email pemilik, filter status (`Semua Bengkel`, `Belum Ada Pemilik`, `Sudah Terhubung`), info wilayah & indikator kelengkapan profil, serta `<datalist>` auto-suggest email.
   - Penugasan dan pelepasan pemilik memanggil RPC `assign_workshop_owner` (otomatis memberi role `member` saat ditugaskan dan mencabut role `member` bila dilepas dan tidak memiliki bengkel lain).
7. **Tab Pengguna & Akses (`UserAccessManagement`)**
   - Melihat daftar seluruh akun (`profiles`), role aktif, dan bengkel terkait, serta mengangkat/mencabut hak `admin` lewat RPC `set_admin_role` (dengan perlindungan anti-cabut admin terakhir).
8. **Tab Pengaturan (`SiteSettingsManagement`)**
   - Mengelola kontak resmi **WhatsApp Sekretariat PPBMR** di `site_settings` untuk tombol CTA beranda.
9. **Tab Riwayat & Analitik (`AuditAndAnalytics`)**
   - Menampilkan ringkasan metrik interaksi (`analytics_events`: kunjungan profil, klik WhatsApp, klik rute Maps, pembaca artikel, serta Top 5 bengkel) dan log audit otomatis (`admin_audit_logs`).

---

## 4. Arsitektur Database, Keamanan & Storage (`drizzle/migrations/`)

Skema PostgreSQL dikelola melalui migrasi SQL di folder `drizzle/migrations/`:

| Migrasi                                           | Ringkasan Perubahan                                                                                                                                                                                                                  |
| :------------------------------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `0000_migration.sql`                              | Enum (`app_role`, `article_status`, `article_visibility`), tabel inti (`profiles`, `user_roles`, `workshops`, `articles`), fungsi `has_role`, `is_member`, `assign_workshop_owner`, trigger keamanan, RLS, serta data awal 8 bengkel |
| `0001_workshop_maps_url.sql`                      | Menambah kolom `maps_url` pada `workshops`                                                                                                                                                                                           |
| `0002_workshop_sort_order_new_workshops.sql`      | Menambah kolom `sort_order` pada `workshops` dan beberapa data bengkel tambahan                                                                                                                                                      |
| `0003_workshop_socials_article_promo.sql`         | Menambah kolom `website`, `instagram`, `facebook`, `youtube`, `tiktok`, `whatsapp`, `profile_article`, `promo_title`, `promo_text`                                                                                                   |
| `0004_article_covers_storage.sql`                 | Membuat bucket publik `article-covers` (maks 5 MB, JPG/PNG/WebP) dan policy Storage                                                                                                                                                  |
| `0005_article_categories_tags_fts.sql`            | Tabel `article_categories`, 4 kategori awal, kolom `category_id` & `tags` pada `articles`, serta indeks GIN `articles_tags_idx` & `articles_fts_idx`                                                                                 |
| `0006_workshop_logos_storage.sql`                 | Membuat bucket publik `workshop-logos` (maks 2 MB, JPG/PNG/WebP) dan policy Storage                                                                                                                                                  |
| `0007_article_draft_and_owner_management.sql`     | Menambah status `draft` ke enum `article_status`, memperbarui trigger `guard_article_status` untuk draf/pending, serta membatasi policy DELETE author hanya untuk `draft` dan `rejected`                                             |
| `0008_seed_ppbmr_members.sql`                     | Seed 27 bengkel resmi anggota PPBMR beserta akun Supabase Auth dan penetapan role `member`                                                                                                                                           |
| `0009_admin_security_and_integrity.sql`           | Pengetatan policy Storage `article-covers` & `workshop-logos`, pencabutan role `member` otomatis saat pemilik dilepas, dan reset `published_at` saat unpublish/tolak                                                                 |
| `0010_admin_phase2_operations.sql`                | Menambah kolom `workshops.is_active`, RPC `set_admin_role`, serta tabel `site_settings` beserta RLS dan seed kontak sekretariat                                                                                                      |
| `0011_admin_phase3_onboarding_and_moderation.sql` | Menambah tabel `workshop_applications` beserta RLS dan RPC `approve_workshop_application`                                                                                                                                            |
| `0012_admin_phase4_audit_and_analytics.sql`       | Menambah tabel `admin_audit_logs` + 4 trigger audit otomatis, serta tabel `analytics_events` beserta RLS                                                                                                                             |
| `0013_production_rls_and_indexes.sql`             | Menegakkan filter `is_active = true` pada RLS baca publik `workshops`, memperbarui kontak WA sekretariat, serta menambah constraint & indeks analitik                                                                                  |
| `0014_cascade_delete_workshop_applications.sql`   | Mengubah FK `workshop_applications.created_workshop_id` menjadi `ON DELETE CASCADE` dan membersihkan riwayat `approved` yang bengkelnya sudah terhapus                                                                               |

### Lapisan Keamanan (Database & Server)

- **Trigger `on_auth_user_created` (`handle_new_user`)**: otomatis membuat profil pengguna baru dan menetapkan pengguna pertama yang mendaftar sebagai `admin`.
- **Trigger `guard_article_status`**: mencegah non-admin menyetel status selain `draft` atau `pending`, mengosongkan `published_at` pada status non-`published` (termasuk saat admin melakukan _unpublish_/penolakan), menjaga `admin_note`, serta mengisi `published_at` saat admin menerbitkan artikel.
- **Trigger `guard_workshop_owner`**: mencegah pemilik non-admin memodifikasi kolom `owner_id` pada tabel `workshops`.
- **Trigger Audit (`audit_article_moderation`, `audit_workshop_admin`, `audit_admin_role_changes`, `audit_workshop_application`)**: mencatat tindakan administratif ke `admin_audit_logs`.
- **Row Level Security (RLS)**:
  - `workshops`: dapat dibaca publik (`anon` & `authenticated`), ditambah/dihapus hanya oleh `admin`, diperbarui oleh `owner_id` atau `admin`.
  - `articles`: publik hanya dapat membaca `published` + `public`; anggota (`is_member`) dapat membaca `published` + `members`; penulis & admin dapat membaca artikel milik sendiri/semua; hapus oleh penulis dibatasi hanya untuk status `draft` atau `rejected`.
  - `article_categories` & `site_settings`: dapat dibaca publik, dikelola penuh oleh `admin`.
  - `workshop_applications`: pemohon dapat membuat dan melihat pengajuan miliknya; `admin` dapat melihat dan memproses pengajuan.
  - `admin_audit_logs`: hanya dapat dibaca oleh `admin` (ditulis oleh trigger database).
  - `analytics_events`: dapat dikirim publik (`anon` & `authenticated`), dapat dibaca oleh `admin` atau pemilik bengkel terkait.
  - **Storage (`article-covers`, `workshop-logos`)**: baca publik, sedangkan `INSERT`/`UPDATE`/`DELETE` dibatasi hanya untuk pemilik folder terkait (`${userId}` atau `workshops.owner_id`) atau `admin`.
- **Middleware Server (`src/start.ts`, `src/integrations/supabase/auth-middleware.ts`)**:
  - `createCsrfMiddleware` untuk seluruh `serverFn`.
  - `requireSupabaseAuth` memvalidasi token Bearer JWT (`supabase.auth.getClaims`) sebelum menjalankan server function `resolveMapsLink` dan `autofillFromMaps`.

---

## 5. Pengujian Otomatis (`src/test/`)

Pengujian unit dijalankan dengan **Vitest** (`npm test` / `vitest run`) pada lingkungan `jsdom` (`vitest.config.ts`). Berkas pengujian yang tersedia meliputi:

| File Pengujian                      | Cakupan Pengujian                                                                                                                           |
| :---------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/test/app-routing.test.tsx`     | Verifikasi pencocokan rute aplikasi `/` pada TanStack Router                                                                                |
| `src/test/index-helpers.test.ts`    | Helper direktori: URL WhatsApp, format tanggal, cuplikan Markdown, parser pencarian multi-token/stopword/proximity, jarak Haversine         |
| `src/test/maps.test.ts`             | Ekstraksi koordinat, nama tempat, dan `place_id` dari berbagai format URL Google Maps serta generator URL rute/embed                        |
| `src/test/youtube.test.ts`          | Ekstraksi ID video YouTube, validasi URL, dan URL embed `youtube-nocookie.com`                                                              |
| `src/test/markdownView.test.tsx`    | Rendering Markdown (heading, list, blockquote, inline formatting, tautan, embed YouTube)                                                    |
| `src/test/chipInput.test.tsx`       | Interaksi input chip layanan/benefit dan pencegahan duplikasi                                                                               |
| `src/test/imageCompression.test.ts` | Utilitas ukuran file dan fallback kompresi gambar                                                                                           |
| `src/test/storage.test.ts`          | Validasi tipe/ukuran file unggahan, guard ID kosong, dan penghapusan cover di Supabase Storage                                              |
| `src/test/admin-helpers.test.ts`    | Payload moderasi admin, slugify, normalisasi WhatsApp, hitung wilayah aktif, kualitas profil, validasi penolakan, ekspor CSV, & label audit |
