# 05: Validasi Seam Route validateSearch & Parameter Dinamis

**What to build:** Mengganti validasi manual parameter pencarian URL pada empat route menjadi schema Zod yang kompatibel dengan Standard Schema TanStack Router (tahan parameter korup lewat `.catch(...)`), mempertahankan link legacy dasbor, dan memvalidasi parameter ID/slug pada halaman detail **Artikel** serta **Bengkel** sebelum memicu query ke database.

**Blocked by:** 01: Fondasi Modul Validasi & Primitif Domain

**Status:** ready-for-agent

- [ ] Empat route (`admin`, `artikel`, `auth`, `dashboard`) memakai schema search Zod dengan `.catch(...)` per field sehingga parameter URL yang dimodifikasi manual atau korup selalu fallback ke nilai aman tanpa melempar `SearchParamError`.
- [ ] Schema search dasbor menjaga kompatibilitas mundur tautan lama (`tab=profile`, `tab=articles`) sekaligus mendukung sub-tab daftar dan tulis **Artikel** secara utuh, sementara schema search admin menyatukan validasi `tab` dan `sub` per tab.
- [ ] Filter direktori halaman utama tetap berada pada state lokal (tidak dipindahkan ke search params URL).
- [ ] Halaman detail **Artikel** memvalidasi parameter ID sebagai UUID dan halaman detail **Bengkel** memvalidasi format slug sebelum menjalankan query ke Supabase; parameter tidak valid langsung menghasilkan data null (state tidak ditemukan) tanpa mengirim query cacat ke database.
- [ ] Uji unit schema pencarian route dan validator param dinamis (termasuk input korup dan legacy link) lolos, dan `npm run check` bersih.
