Status: ready-for-agent

# Spesifikasi: Penerapan Validasi Zod Menyeluruh pada Seam Aplikasi

## Problem Statement

Saat ini validasi input dan output di direktori PPBMR baru menggunakan Zod pada sebagian kecil endpoint autofill, sementara seluruh alur pengelolaan **Bengkel**, **Pengajuan Bengkel**, **Artikel**, parameter pencarian route, autentikasi, upload media, pengaturan situs, RPC **Admin**, dan pelacakan analitik masih mengandalkan pemeriksaan manual yang tersebar atau tidak divalidasi sama sekali. Akibatnya:

- Data tidak valid atau URI berbahaya (seperti skema non-HTTP pada tautan situs, media sosial, atau tautan peta) dapat lolos tersimpan ke database dan dirender ke tautan publik.
- Pengosongan kolom wajib atau format WhatsApp yang keliru pada profil **Bengkel** memicu perilaku fallback diam-diam (*silent fallback*) tanpa umpan balik kesalahan kepada **Pemilik Bengkel** maupun **Admin**.
- Respons JSON dari gateway AI pada fitur autofill belum divalidasi strukturnya, sehingga JSON terpotong atau tipe field yang meleset dapat menyebabkan kegagalan runtime atau mengotori state formulir.
- Parameter pencarian URL yang dimodifikasi manual maupun parameter dinamis route yang cacat (misalnya non-UUID pada halaman detail **Artikel**) tidak tersaring sebelum memicu query ke database.

## Solution

Membangun satu lapisan modul validasi dan normalisasi berbasis Zod sebagai *single source of truth* yang dipakai langsung oleh seluruh formulir klien, server function, dan validator route (sesuai ADR-0001), dengan perilaku *strict fail-fast* pada mutasi data dan *graceful degradation* pada parameter pencarian URL.

Seluruh pemanggil di klien menerima satu bentuk hasil validasi yang seragam (`{ ok: true, data } | { ok: false, message, fieldErrors }`) sehingga pesan error berbahasa Indonesia ditampilkan secara konsisten melalui notifikasi toast sekaligus dapat menandai field yang bermasalah tanpa menambah library formulir baru.

## User Stories

1. Sebagai **Pemilik Bengkel**, saya ingin mendapat pesan kesalahan yang jelas berbahasa Indonesia saat nama atau alamat **Bengkel** dikosongkan, agar perubahan tidak menimpa diam-diam dengan data lama tanpa sepengetahuan saya.
2. Sebagai **Pemilik Bengkel**, saya ingin tautan website dan media sosial **Bengkel** (Instagram, TikTok, YouTube, Facebook) dinormalisasi dari handle maupun URL penuh dan ditolak jika format atau domainnya tidak aman, agar profil publik **Bengkel** selalu valid dan aman diklik pengunjung.
3. Sebagai **Pemilik Bengkel**, saya ingin nomor WhatsApp **Bengkel** dinormalisasi otomatis ke format tautan WhatsApp internasional dengan panjang 8–15 digit dan ditolak jika tidak mengandung digit yang valid, agar tombol hubungi WhatsApp tidak tersimpan kosong atau rusak diam-diam.
4. Sebagai **Pemilik Bengkel**, saya ingin kolom telepon kantor tetap menerima format telepon lokal atau ekstensi yang fleksibel (dengan panjang wajar dan minimal mengandung digit bila diisi), agar nomor telepon tetap mudah dimasukkan.
5. Sebagai **Pemilik Bengkel**, saya ingin sistem mewajibkan judul promo saat toggle promo **Bengkel** diaktifkan, agar promo yang saya simpan benar-benar tampil di halaman publik **Bengkel**.
6. Sebagai **Pemilik Bengkel**, saya ingin proses autofill profil **Bengkel** dari tautan Google Maps tetap menyelamatkan field yang valid dari hasil AI meskipun ada sebagian field respons AI yang bertipe salah, agar proses pengisian profil tidak gagal total atau merusak formulir.
7. Sebagai **Pemilik Bengkel**, saya ingin tautan Google Maps dan koordinat lokasi tervalidasi domain resmi serta rentang koordinat bumi yang sah sebelum disimpan atau diproses server function, agar titik peta **Bengkel** selalu akurat.
8. Sebagai anggota yang mengajukan **Bengkel** baru, saya ingin seluruh isian **Pengajuan Bengkel** (nama, wilayah resmi, alamat, telepon, tautan Google Maps, koordinat, catatan) tervalidasi sebelum dikirim ke **Admin**, agar pengajuan tidak gagal saat disetujui.
9. Sebagai **Pemilik Bengkel**, saya ingin formulir penulisan **Artikel** (baik saat disimpan sebagai draf maupun diajukan untuk tinjauan) memvalidasi judul, kategori utama, isi artikel, tag, dan tautan gambar sampul sebelum dikirim, agar **Artikel** siap ditinjau **Admin**.
10. Sebagai **Admin**, saya ingin saat menolak **Artikel** sistem mewajibkan catatan revisi yang memadai dan saat menerbitkan **Artikel** memastikan **Visibilitas Artikel** valid, agar alur moderasi tetap konsisten dengan aturan database.
11. Sebagai **Admin**, saya ingin manajemen kategori **Artikel** memvalidasi nama, format slug, dan urutan tampil bilangan bulat non-negatif sebelum disimpan, agar struktur kategori tetap rapi.
12. Sebagai **Admin**, saya ingin formulir tambah/ubah **Bengkel**, penugasan **Pemilik Bengkel**, persetujuan **Pengajuan Bengkel**, perubahan hak akses **Admin**, dan pengaturan nomor WhatsApp sekretariat memvalidasi seluruh argumen (UUID, email, koordinat, wilayah, urutan tampil, nomor WhatsApp) sebelum memanggil mutasi atau RPC, agar error Postgres mentah tidak muncul ke UI.
13. Sebagai **Admin** dan pengguna terautentikasi, saya ingin parameter pencarian URL pada halaman panel **Admin**, daftar **Artikel**, halaman autentikasi, dan dasbor **Pemilik Bengkel** selalu jatuh ke nilai default aman saat dimodifikasi manual di bilah alamat, agar halaman tidak pernah rusak karena parameter URL korup.
14. Sebagai pengunjung publik, saya ingin saat membuka URL detail **Artikel** dengan ID non-UUID atau detail **Bengkel** dengan slug berformat tidak valid, aplikasi langsung menampilkan halaman tidak ditemukan tanpa mengirim query cacat ke database.
15. Sebagai pengguna baru maupun anggota terdaftar, saya ingin formulir masuk, daftar, lupa kata sandi, atur ulang kata sandi, dan ubah kata sandi memvalidasi nama, email, panjang kata sandi (6–128 karakter), dan kesesuaian konfirmasi kata sandi dengan pesan berbahasa Indonesia sebelum memanggil layanan autentikasi.
16. Sebagai pengunggah gambar sampul **Artikel** atau logo **Bengkel**, saya ingin parameter pengenal folder (UUID), tipe MIME, ekstensi file whitelist, ukuran berkas, dan URL penghapusan gambar tervalidasi sebelum menyentuh storage, agar unggahan gagal cepat dengan pesan yang jelas.
17. Sebagai pengunjung publik dan pengelola sistem, saya ingin pengiriman peristiwa analitik memastikan keterkaitan UUID **Bengkel** atau **Artikel** terpenuhi sebelum dikirim ke database, agar batasan integritas data tetap terjaga.
18. Sebagai pengunjung direktori, saya ingin seluruh tautan arah dan profil Google Maps publik terjamin hanya memakai protokol HTTP/HTTPS yang aman, sehingga tidak ada tautan berbahaya yang dirender ke antarmuka.

## Implementation Decisions

- **Arsitektur Modul Validasi Terpusat (Sesuai ADR-0001)**:
  - Seluruh aturan validasi, transformasi, dan normalisasi domain dipusatkan dalam modul schema shared tanpa menambah lapisan REST API proxy maupun library formulir tambahan (`react-hook-form`).
  - Setiap modul schema mengekspos helper seragam yang mengembalikan hasil bertipe diskriminasi (`{ ok: true, data }` atau `{ ok: false, message, fieldErrors }`), sehingga komponen UI cukup memanggil satu fungsi validasi untuk memperoleh payload bersih yang siap dikirim ke mutasi sekaligus pesan error pertama untuk toast dan peta error per-field.
  - Seluruh komponen formulir mempertahankan state React yang sudah ada dan memetakan `fieldErrors` untuk menampilkan umpan balik error pada field terkait.

- **Batas File yang Dikecualikan**:
  - Berkas integrasi Supabase yang bertanda *auto-generated* tidak dimodifikasi; validasi dan penguatan tambahan dilakukan di lapisan modul aplikasi di luar berkas generated tersebut.

- **Seam 1 — Modul Autofill Google Maps & AI Gateway**:
  - Validator input server function pencarian tautan Maps membersihkan spasi (trim), memastikan panjang maksimal 2000 karakter, dan memvalidasi domain resmi Google Maps di dalam schema Zod sebelum handler dieksekusi.
  - Ekstraksi koordinat fallback dari HTML Google Maps pada server function wajib memeriksa keterbatasan angka (`Number.isFinite`) dan batas geografis (latitude `[-90, 90]`, longitude `[-180, 180]`), divalidasi melalui schema output terstruktur.
  - Validator input server function autofill memvalidasi tautan Google Maps resmi dan memvalidasi field website opsional sebagai URL HTTP/HTTPS publik yang aman.
  - Respons gateway AI dan hasil penguraian JSON argumen tool call dibungkus parser JSON aman lalu diproses per-field secara parsial (sanitasi parsial): field dengan tipe dan batas yang valid dipertahankan, sedangkan field yang cacat atau bertipe salah dibuang dengan aman tanpa menggagalkan keseluruhan hasil autofill.
  - Tautan media sosial dan website hasil scraping HTML divalidasi dengan validator URL aman sebelum dikembalikan ke klien.

- **Seam 2 — Modul Bengkel, Pengajuan Bengkel & Keamanan Tautan**:
  - Kebijakan *strict fail-fast* menggantikan seluruh *silent fallback* lama: mengosongkan nama atau alamat **Bengkel** menolak penyimpanan dengan pesan error; memasukkan string non-kosong tanpa 8–15 digit yang valid pada kolom WhatsApp menolak penyimpanan alih-alih mengubahnya menjadi `null`; memasukkan tautan tidak valid atau skema non-HTTP pada media sosial/website/tautan Maps menolak penyimpanan.
  - Normalizer kontak & media sosial dipusatkan sebagai transformasi schema:
    - WhatsApp (pada profil **Bengkel**, manajemen **Admin**, dan pengaturan sekretariat) dinormalisasi ke format tautan internasional `62...` dengan panjang 8–15 digit.
    - Telepon kantor bersifat opsional, maksimal 30 karakter, dan wajib mengandung minimal 6 digit apabila diisi.
    - Website, Instagram, TikTok, YouTube, dan Facebook menerima handle maupun URL, dinormalisasi ke `https://...`, lalu wajib lolos pemeriksaan URL eksternal aman serta pengecekan domain platform masing-masing ketika berbentuk URL penuh.
  - Helper tautan Google Maps publik memastikan fungsi pembentuk tautan profil bisnis hanya mengembalikan URL dengan protokol `http:` atau `https:` (fallback ke URL pencarian berbasis nama/alamat/koordinat bila `maps_url` tersimpan tidak valid) dan fungsi URL Google Maps aman memverifikasi domain Google Maps yang diizinkan.
  - Aturan batas profil **Bengkel** dan **Pengajuan Bengkel**:
    - Nama **Bengkel**: 2–120 karakter; alamat: 5–300 karakter; deskripsi ringkas: maks. 500 karakter; profil organisasi: maks. 2.000 karakter; artikel profil: maks. 10.000 karakter; catatan pengajuan: maks. 500 karakter.
    - Wilayah harus termasuk dalam daftar wilayah resmi direktori.
    - Daftar layanan dan benefit masing-masing maksimal 25 item, dengan setiap item maksimal 60 karakter dan tidak kosong.
    - Saat toggle promo aktif, judul promo wajib diisi (2–100 karakter) dan teks promo dibatasi maksimal 500 karakter.
    - Koordinat wajib berada dalam rentang `[-90, 90]` untuk latitude dan `[-180, 180]` untuk longitude; `sort_order` harus bilangan bulat atau null.

- **Seam 3 — Modul Artikel, Moderasi & Kategori**:
  - Schema pengajuan/penyimpanan **Artikel** oleh **Pemilik Bengkel** menerapkan aturan konsisten untuk status `draft` dan `pending`: judul 3–160 karakter, kategori utama wajib UUID valid, isi konten 10–50.000 karakter, tag maksimal 10 item dengan masing-masing 1–40 karakter, dan tautan sampul opsional yang lolos pemeriksaan URL HTTP/HTTPS aman.
  - Schema moderasi **Artikel** oleh **Admin** memvalidasi transisi status (`pending | published | rejected`), mewajibkan **Visibilitas Artikel** (`public | members`) ketika status `published`, serta mewajibkan catatan penolakan (5–1.000 karakter) ketika status `rejected`. Edit cepat **Admin** memvalidasi judul, isi, dan kategori UUID (atau null).
  - Schema kategori **Artikel** memvalidasi nama (2–60 karakter), format slug lowercase alfanumerik dengan tanda hubung, dan urutan tampil bilangan bulat `>= 0`.

- **Seam 4 — Modul Validasi Routing & Parameter URL**:
  - Empat route yang memiliki parameter pencarian (admin, daftar artikel, autentikasi, dasbor) memakai schema Zod langsung (kompatibel dengan Standard Schema pada TanStack Router) di mana setiap field dilengkapi `.catch(...)` / nilai default agar URL korup tidak memicu `SearchParamError`.
  - Schema pencarian dasbor mempertahankan kompatibilitas mundur tautan legacy (`tab=profile`, `tab=articles`) dan memperbaiki dukungan sub-tab daftar maupun tulis artikel.
  - Schema pencarian admin menyatukan validasi `tab` dan `sub` sehingga penyempitan tipe manual di komponen halaman dapat disederhanakan.
  - Route halaman utama direktori tetap menggunakan state lokal untuk filter dan tidak diubah menjadi search params URL.
  - Route dinamis detail **Artikel** memvalidasi UUID dan route detail **Bengkel** memvalidasi format slug sebelum loader/query memanggil Supabase; parameter yang tidak valid langsung menghasilkan data null (tampilan "Tidak ditemukan") tanpa mengirim query cacat ke Postgres.

- **Seam 5 — Modul Autentikasi, Storage, RPC Admin, Pengaturan Situs & Analitik**:
  - Schema autentikasi mencakup login, registrasi (nama 2–100 karakter, email valid dengan trim), lupa kata sandi, atur ulang kata sandi, dan ubah kata sandi (panjang kata sandi 6–128 karakter, kecocokan konfirmasi kata sandi).
  - Validasi parameter upload storage memeriksa UUID valid untuk pengenal pengguna dan **Bengkel**, ukuran maksimum berkas, tipe MIME yang diizinkan, whitelist ekstensi berkas (`jpg`, `jpeg`, `png`, `webp`), serta validitas URL HTTP/HTTPS sebelum penghapusan sampul.
  - Parameter tiga RPC **Admin** divalidasi sebelum panggilan jaringan: UUID pengajuan + rentang koordinat untuk persetujuan **Pengajuan Bengkel**, UUID **Bengkel** + email valid (atau string kosong untuk melepas kepemilikan) untuk penugasan **Pemilik Bengkel**, dan UUID pengguna + boolean untuk penetapan peran **Admin**.
  - Pengaturan WhatsApp sekretariat memakai aturan normalisasi & panjang digit WhatsApp (8–15 digit).
  - Pengiriman peristiwa analitik divalidasi sebelum memanggil Supabase sehingga jenis peristiwa valid serta minimal salah satu dari UUID **Bengkel** atau UUID **Artikel** wajib tersedia sesuai constraint database.

## Testing Decisions

- **Prinsip Pengujian**: Pengujian hanya dilakukan pada *seam* publik (interface modul schema, fungsi helper URL/storage/analitik, parser server function, dan komponen UI pada boundary pengguna) tanpa mem-mock kolaborator internal atau menguji detail implementasi privat. Nilai ekspektasi harus berupa literal independen, bukan hasil komputasi ulang logika produksi.
- **Boundary Mock**: Hanya mem-mock boundary eksternal di luar kendali sistem (gateway AI / `fetch` jaringan pada autofill, klien Supabase atau fungsi wrapper-nya pada uji integrasi komponen/handler).
- **Modul & Seam yang Diuji**:
  - Unit & boundary tests untuk setiap modul schema (Seam 1–5): input valid, normalisasi, batas panjang, skema URI berbahaya (`javascript:`, `data:`, host internal), koordinat di luar batas, aturan kondisional promo & moderasi artikel, sanitasi parsial output AI, serta ketahanan `.catch()` parameter pencarian route.
  - Uji helper URL Maps & storage & analitik untuk memastikan proteksi protokol, whitelist ekstensi/UUID, dan constraint `analytics_events`.
  - Uji interaksi komponen UI (Testing Library) yang memverifikasi pesan error ditampilkan dan mutasi Supabase tidak dipanggil saat input tidak valid, serta mutasi dipanggil dengan payload ternormalisasi saat input valid.
- **Prior Art di Codebase**: Mengikuti pola pengujian Vitest dan React Testing Library yang sudah ada pada test helper direktori, helper dashboard, helper admin, peta Google Maps, keamanan URL, storage, serta uji UI komponen manajemen bengkel dan dashboard mobile.

## Out of Scope

- Migrasi filter halaman utama direktori ke URL search params.
- Penambahan library formulir baru (`react-hook-form`) atau perubahan arsitektur menuju REST API proxy untuk mutasi CRUD.
- Perubahan skema database, migrasi Drizzle, kebijakan RLS, atau trigger PostgreSQL.
- Penyuntingan berkas integrasi Supabase yang bertanda *auto-generated*.

## Further Notes

- Implementasi dipecah menjadi tiket vertikal *tracer-bullet* per seam sesuai alur `/to-tickets` dengan tetap menjaga kelulusan `npm run check` dan `npm run build` (serta `npm run cf:dev` pada perubahan server function / SSR).
- Referensi audit rinci dan pemetaan lokasi berkas awal tersedia pada dokumentasi audit validasi Zod di repositori.
