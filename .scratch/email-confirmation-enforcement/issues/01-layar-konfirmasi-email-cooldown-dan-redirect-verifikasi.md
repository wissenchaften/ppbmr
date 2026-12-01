# 01: Layar Status Konfirmasi Email, Cooldown 60 Detik, dan Redirect Verifikasi

**What to build:** Memperbarui alur antarmuka autentikasi dan validasi parameter query verifikasi agar **Pengguna** atau calon **Pemilik Bengkel** yang mendaftar dengan email selalu diarahkan ke layar status "Cek Email Anda" dengan jeda kirim ulang 60 detik, jalur kirim ulang dari login ditolak maupun email duplikat (`identities` kosong) berpesan netral terhubung ke layar yang sama, dan klik tautan verifikasi masuk otomatis dengan notifikasi konfirmasi berhasil.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Schema parameter pencarian autentikasi mendukung penanda hasil verifikasi email (`verified`) dengan fallback aman bila nilai korup.
- [x] Pendaftaran dengan email mengarahkan `emailRedirectTo` ke halaman autentikasi dengan penanda verifikasi dan mengganti formulir daftar menjadi layar status "Cek Email Anda" yang menampilkan alamat email tujuan, pengingat folder Spam/Promosi, tombol kirim ulang dengan cooldown 60 detik, serta opsi ganti email atau kembali ke Masuk.
- [x] Login yang ditolak karena email belum dikonfirmasi dan kasus email duplikat (`identities` kosong) saat daftar menyediakan aksi kirim ulang yang masuk ke layar status konfirmasi dengan cooldown 60 detik dan pesan netral anti-enumerasi untuk kasus duplikat.
- [x] Kedatangan sesi aktif dari tautan verifikasi menampilkan notifikasi sukses konfirmasi email sebelum beralih ke beranda, sedangkan login Google OAuth langsung masuk tanpa memicu notifikasi konfirmasi email baru.
- [x] Uji unit schema dan uji interaksi UI untuk seluruh jalur baru lolos pada suite Vitest.
