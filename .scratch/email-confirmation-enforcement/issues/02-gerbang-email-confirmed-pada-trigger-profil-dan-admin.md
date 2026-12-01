# 02: Gerbang email_confirmed_at pada Trigger Profil dan Peran Admin Pertama

**What to build:** Menambahkan migrasi SQL append-only agar pencatatan profil pengguna serta penunjukan **Admin** pertama di database hanya terjadi setelah kolom waktu konfirmasi email pada akun autentikasi terisi (termasuk untuk akun Google OAuth), sekaligus membersihkan baris profil yatim yang belum pernah dikonfirmasi sehingga daftar **Admin** dan penugasan **Pemilik Bengkel** hanya menampilkan akun terverifikasi.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Trigger database pada tabel akun autentikasi berjalan pada peristiwa penyisipan maupun pembaruan kolom `email_confirmed_at`.
- [x] Baris profil dan pemeriksaan peran **Admin** pertama hanya dijalankan ketika `email_confirmed_at` tidak bernilai `NULL`, dengan upsert idempoten pada profil.
- [x] Baris profil lama yang belum terkonfirmasi dan tidak terkait dengan **Bengkel**, **Pengajuan Bengkel**, maupun peran pengguna dibersihkan secara aman oleh migrasi.
- [x] Jurnal migrasi Drizzle tercatat rapi tanpa mengubah file migrasi sebelumnya.
