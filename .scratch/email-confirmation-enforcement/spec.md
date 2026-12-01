Status: ready-for-agent

# Spesifikasi: Wajib Konfirmasi Email Sebelum Login & Pendaftaran Terverifikasi

## Problem Statement

Saat ini alur pendaftaran akun di portal PPBMR masih memiliki celah pengalaman dan integritas data ketika kebijakan **wajib konfirmasi email sebelum masuk** diberlakukan:

- Setelah **Pengguna** atau calon **Pemilik Bengkel** mengisi formulir daftar, layar tetap menampilkan formulir daftar kosong dengan hanya notifikasi toast singkat. Jika toast terlewat atau email masuk folder Spam, pendaftar tidak tahu alamat email mana yang harus diperiksa, tidak bisa mengirim ulang tautan konfirmasi dengan batas waktu aman, dan berisiko menekan daftar berulang kali hingga terkena rate limit.
- Jika seseorang mendaftar ulang memakai email yang sama sebelum sempat mengonfirmasi percobaan pertama, sistem hanya memunculkan pesan error bahwa email sudah terdaftar tanpa menyediakan pintasan untuk mengirim ulang tautan verifikasi.
- Ketika tautan konfirmasi di email diklik dan sesi otomatis aktif, halaman autentikasi langsung mengalihkan ke beranda tanpa memberi tahu bahwa email baru saja berhasil dikonfirmasi (dan tanpa membedakannya dari login Google OAuth biasa).
- Di sisi database, trigger pembuatan profil langsung memasukkan baris ke tabel profil pada saat pendaftaran awal sebelum `email_confirmed_at` terisi. Akibatnya, akun dengan salah ketik email atau akun yang tidak pernah dikonfirmasi tetap muncul di daftar **Admin**, dropdown penugasan **Pemilik Bengkel**, dan bahkan berpotensi tercatat sebagai **Admin** pertama pada database kosong.

## Solution

Menyelaraskan seluruh alur konfirmasi email secara end-to-end dari antarmuka autentikasi, validasi parameter URL, trigger database, hingga dokumentasi konfigurasi Supabase & Resend Custom SMTP:

- Mengarahkan setiap tautan konfirmasi email dari pendaftaran maupun pengiriman ulang ke halaman autentikasi dengan penanda verifikasi agar aplikasi dapat menampilkan konfirmasi sukses sebelum masuk otomatis ke beranda.
- Mengganti formulir daftar setelah pengiriman berhasil menjadi layar status khusus **"Cek Email Anda"** yang menampilkan alamat email tujuan, panduan memeriksa folder Spam/Promosi, tombol kirim ulang dengan penghitung mundur **60 detik**, dan opsi kembali/ganti email. Jalur kirim ulang dari gagal login (*Email belum dikonfirmasi*) disatukan ke layar status yang sama.
- Menyediakan pintasan kirim ulang yang aman (anti-enumerasi, pesan netral, cooldown 60 detik) ketika pendaftaran mengembalikan identitas kosong (email sudah terdaftar atau belum terkonfirmasi).
- Memperketat trigger database agar profil pengguna dan penetapan **Admin** pertama hanya dibuat setelah `email_confirmed_at` terisi (termasuk untuk login Google OAuth yang sudah terverifikasi otomatis).
- Melengkapi panduan deployment dengan checklist aktivasi *Confirm email*, pola *Redirect URLs*, dan integrasi **Resend** sebagai Custom SMTP produksi.

## User Stories

1. Sebagai **Pengguna** baru yang mendaftar dengan email dan kata sandi, saya ingin langsung diarahkan ke layar status "Cek Email Anda" yang menampilkan email tujuan saya setelah menekan Daftar, agar saya tahu langkah konfirmasi berikutnya dengan jelas.
2. Sebagai pendaftar baru yang tidak menerima email di kotak masuk utama, saya ingin melihat pengingat memeriksa folder Spam/Promosi di layar status konfirmasi, agar saya tidak mengira sistem rusak.
3. Sebagai pendaftar baru, saya ingin tombol kirim ulang tautan konfirmasi dilengkapi penghitung mundur 60 detik, agar saya tidak memicu rate limit server pengiriman email secara tidak sengaja.
4. Sebagai pendaftar yang salah mengetik alamat email saat mendaftar, saya ingin tombol "Ganti Email / Kembali" di layar status konfirmasi untuk memperbaiki email atau kembali ke halaman Masuk.
5. Sebagai pendaftar yang mengklik tautan konfirmasi di email, saya ingin langsung otomatis masuk ke portal dan melihat pesan bahwa email saya berhasil dikonfirmasi sebelum diarahkan ke beranda, agar saya tidak perlu mengetik ulang kata sandi lagi.
6. Sebagai **Pengguna** yang mencoba masuk sebelum mengklik tautan konfirmasi, saya ingin melihat pesan berbahasa Indonesia yang jelas beserta tombol kirim ulang email konfirmasi yang membawa saya ke layar status konfirmasi dengan cooldown 60 detik.
7. Sebagai pendaftar yang mengulang pendaftaran dengan email yang sama sebelum sempat konfirmasi, saya ingin melihat pintasan kirim ulang tautan konfirmasi dengan pesan netral yang aman, tanpa membocorkan apakah akun tersebut sudah aktif atau belum kepada pihak lain.
8. Sebagai **Pengguna** yang masuk menggunakan Google OAuth, saya ingin langsung masuk ke beranda tanpa diminta konfirmasi email tambahan dan tanpa muncul toast konfirmasi email baru.
9. Sebagai **Admin**, saya ingin akun yang emailnya belum terkonfirmasi tidak muncul di daftar pengelolaan pengguna maupun dropdown penugasan **Pemilik Bengkel**, agar hanya akun terverifikasi yang dapat ditunjuk mengelola **Bengkel** atau diberi hak **Admin**.
10. Sebagai pengelola sistem, saya ingin pada instalasi database baru, akun pertama yang tidak pernah mengonfirmasi email tidak otomatis menjadi **Admin**, melainkan hak **Admin** pertama hanya diberikan setelah verifikasi email selesai.
11. Sebagai developer/operator deployment, saya ingin panduan deployment memuat langkah pasti aktivasi Confirm Email di Supabase, konfigurasi Redirect URLs, serta penyiapan **Resend** Custom SMTP, agar batas kuota pengiriman email bawaan Supabase tidak menghambat pendaftaran nyata.

## Implementation Decisions

- **Penegakan Sumber Kebenaran**: Kewajiban konfirmasi email ditegakkan pada lapisan Supabase Authentication (pengaturan *Confirm email* aktif pada environment Staging dan Production), bukan validasi klien semata; UI tetap menangani skenario apabila environment pengembangan tidak sengaja menerbitkan sesi langsung saat pendaftaran.
- **Parameter Route Verifikasi**: Schema validasi query route autentikasi diperluas untuk menerima parameter opsional penanda hasil verifikasi email (`verified`), sehingga redirect dari tautan konfirmasi email dapat dibedakan secara pasti dari redirect login Google OAuth maupun pemulihan kata sandi.
- **Layar Status Konfirmasi Terpadu**: Halaman autentikasi menambahkan state target email konfirmasi dan timer cooldown **60 detik** yang digunakan bersama oleh tiga titik masuk: (a) pendaftaran baru yang menunggu konfirmasi, (b) pengiriman ulang dari kegagalan login *"Email belum dikonfirmasi"*, dan (c) pintasan kirim ulang dari kasus email duplikat (`identities` kosong).
- **Pesan Netral Anti-Enumerasi**: Pada kasus pendaftaran dengan email yang mengembalikan daftar identitas kosong, pengiriman ulang menggunakan pesan netral yang tidak mengungkapkan apakah email sudah aktif atau masih menunggu verifikasi.
- **Trigger Profil Berbasis Konfirmasi Email**: Fungsi trigger pencatatan profil pengguna pada database diperbarui agar berjalan pada peristiwa `INSERT` maupun `UPDATE` kolom waktu konfirmasi email, dan hanya menyisipkan baris profil serta memeriksa pemberian peran **Admin** pertama ketika waktu konfirmasi email tidak bernilai `NULL`. Migrasi bersifat append-only dan juga membersihkan baris profil yatim yang belum terkonfirmasi dan belum memiliki relasi **Bengkel**, **Pengajuan Bengkel**, atau peran.
- **Operasional SMTP Resend**: Panduan deployment diperbarui dengan langkah konfigurasi **Confirm email**, izin wildcard Redirect URLs untuk parameter verifikasi dan pemulihan sandi, serta penyiapan Custom SMTP **Resend** (termasuk verifikasi domain SPF/DKIM).

## Testing Decisions

- **Prinsip Pengujian**: Pengujian memverifikasi perilaku antarmuka dan kontrak helper dari sudut pandang pengguna (elemen DOM yang tampak, status disabled/timer, pemanggilan client auth, serta notifikasi toast/alert), bukan detail state internal komponen.
- **Seam Utama yang Diuji**:
  1. **Seam UI Halaman Autentikasi & Validasi Route**: Menguji alur penuh pendaftaran menuju layar status konfirmasi, hitung mundur 60 detik pada tombol kirim ulang, jalur login ditolak belum konfirmasi menuju layar status yang sama, jalur email duplikat (`identities` kosong) dengan pintasan kirim ulang berpesan netral, serta kedatangan callback verifikasi email yang menampilkan pesan sukses dan mengalihkan ke beranda sambil memastikan login Google tidak memicu pesan verifikasi email.
  2. **Seam Schema & Helper Autentikasi**: Menguji parsing parameter query verifikasi di schema route serta helper terjemahan/deteksi error autentikasi.
  3. **Seam Migrasi Database**: Memverifikasi struktur SQL trigger dan kebersihan query/RPC terhadap skema tabel yang ada (eksekusi aktual di Supabase Dev/Staging mengikuti prosedur rilis aman sebelum produksi).
- **Prior Art**: Mengikuti pola pengujian interaksi UI pada suite uji autentikasi dan form di direktori pengujian yang sudah ada (mock `@/integrations/supabase/client`, `@/lib/auth`, dan `sonner`, serta pembersihan timer palsu setelah test cooldown).

## Out of Scope

- Pembuatan halaman atau API backend kustom untuk mengirim email verifikasi di luar Supabase Auth + Custom SMTP **Resend**.
- Perubahan alur pendaftaran maupun verifikasi akun Google OAuth (akun Google tetap terverifikasi otomatis oleh penyedia).
- Mengubah atau menghapus data **Pengguna** atau **Pemilik Bengkel** yang sudah terkonfirmasi atau sudah memiliki keterkaitan **Bengkel** / **Pengajuan Bengkel**.

## Further Notes

- Fitur ini bergantung pada pengaturan aktif di Dashboard Supabase (*Confirm email = ON* dan *Redirect URLs* mengizinkan parameter query pada route autentikasi) serta konfigurasi Custom SMTP **Resend** untuk kapasitas produksi.
