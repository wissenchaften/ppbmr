# Audit Menyeluruh Titik Validasi Zod — Direktori Bengkel PPBMR

Dokumen ini memetakan seluruh titik batas (_boundary_) pada proyek `bengkelmobil` untuk mengidentifikasi bagian yang **sudah menggunakan Zod**, **belum menggunakan Zod / masih validasi manual**, serta **celah keamanan, integritas data, dan UX** yang perlu ditangani. Seluruh temuan merujuk langsung ke kode sumber dan konfigurasi terpasang di repositori.

---

## Ringkasan Eksekutif & Status Stack

| Komponen / Dependensi | Versi Terpasang | Sumber | Catatan Kompatibilitas Zod |
| :--- | :--- | :--- | :--- |
| `zod` | `^3.25.76` (terpasang `3.25.76`) | [`package.json`](../package.json#L52), [`node_modules/zod/package.json`](../node_modules/zod/package.json#L3) | Mengimplementasikan protokol Standard Schema (`"~standard"`) di [`node_modules/zod/v3/types.d.ts`](../node_modules/zod/v3/types.d.ts#L54). |
| `@tanstack/react-router` | `1.170.41` | [`package.json`](../package.json#L37) | `validateSearch` mendukung `StandardSchemaValidator`, `ValidatorObj` (`.parse`), dan `ValidatorFn` via [`validators.d.ts`](../node_modules/@tanstack/router-core/dist/esm/validators.d.ts#L6-L45) & [`router.js`](../node_modules/@tanstack/router-core/dist/esm/router.js#L869-L880). |
| `@tanstack/react-start` | `1.168.60` | [`package.json`](../package.json#L38) | `createServerFn().validator(...)` memakai tipe `Validator` dari `@tanstack/router-core` ([`createServerFn.d.ts`](../node_modules/@tanstack/start-client-core/dist/esm/createServerFn.d.ts#L2-L80)) sehingga menerima schema Zod secara langsung. |
| `@supabase/supabase-js` | `^2.117.2` | [`package.json`](../package.json#L34) | Mutasi ke DB/RPC/Storage dilakukan langsung dari klien menggunakan token user; tidak ada lapisan API REST perantara selain 2 Server Functions AI/Maps. |

### Ringkasan Kondisi Saat Ini
- **Sudah memakai Zod**: hanya **1 file** ([`src/lib/autofill.functions.ts`](../src/lib/autofill.functions.ts#L2)), itu pun hanya untuk validasi input 2 server function (`resolveMapsLink` dan `autofillFromMaps`).
- **Belum memakai Zod**:
  - Output AI (`JSON.parse(args)`) dan struktur respons gateway AI di `autofillFromMaps`.
  - Seluruh **6 route** yang memiliki `validateSearch` atau parameter dinamis (`/admin`, `/artikel/`, `/artikel/$id`, `/auth`, `/dashboard`, `/bengkel/$slug`, serta `/` bila nantinya disinkronkan ke URL).
  - Seluruh **14+ titik mutasi** klien ke Supabase (DB `.insert()`/`.update()`/`.upsert()`/`.delete()`, 3 RPC admin, Auth `signIn`/`signUp`/`reset`/`updateUser`, serta upload Storage).
  - Normalisasi URL media sosial, `maps_url`, `env` variables, dan payload `analytics_events`.

---

## 1. Titik yang Sudah Memakai Zod & Celahnya

Saat ini hanya [`src/lib/autofill.functions.ts`](../src/lib/autofill.functions.ts#L1-L231) yang mengimpor dan menggunakan `zod`.

### 1.1 `resolveMapsLink` ([`src/lib/autofill.functions.ts`](../src/lib/autofill.functions.ts#L37-L98))
- **Implementasi saat ini (L39):**
  ```ts
  .validator((d) => z.object({ mapsUrl: z.string().url().max(2000) }).parse(d))
  ```
- **Celah yang ditemukan:**
  1. **Tidak di-`.trim()` sebelum `.url()`**: Di pemanggilnya ([`src/routes/dashboard.tsx`](../src/routes/dashboard.tsx#L262), [`WorkshopManagement.tsx`](../src/components/admin/WorkshopManagement.tsx#L288), [`WorkshopApplicationPanel.tsx`](../src/components/dashboard/WorkshopApplicationPanel.tsx#L50)), klien memang melakukan `.trim()`, tetapi validator server tetap menerima spasi bila dipanggil langsung. Selain itu, pengecekan domain resmi Google Maps (`isAllowedGoogleMapsUrl`) baru dilakukan di dalam handler ([L41-43](../src/lib/autofill.functions.ts#L41-L43)), belum disatukan sebagai `.refine()` di schema Zod.
  2. **Output ekstraksi HTML tidak divalidasi bounds/finite**: Pada [L80-89](../src/lib/autofill.functions.ts#L80-L89), `lat = Number(centerMatch[1])` dan `lng = Number(centerMatch[2])` tidak memeriksa `Number.isFinite`, batas latitude `[-90, 90]`, atau longitude `[-180, 180]` (berbeda dengan `parseMapsInfo` di [`src/lib/maps.ts`](../src/lib/maps.ts#L148-L182) yang sudah memeriksa batas koordinat).
  3. **Penanganan error validasi tidak informatif di UI**: Pemanggil di [`dashboard.tsx`](../src/routes/dashboard.tsx#L284-L286), [`WorkshopManagement.tsx`](../src/components/admin/WorkshopManagement.tsx#L312-L314), dan [`WorkshopApplicationPanel.tsx`](../src/components/dashboard/WorkshopApplicationPanel.tsx#L67-L69) menangkap semua error (termasuk `ZodError` input tidak valid) dengan pesan generik `"Gagal memeriksa/mengurai link Google Maps."`.

### 1.2 `autofillFromMaps` ([`src/lib/autofill.functions.ts`](../src/lib/autofill.functions.ts#L100-L231))
- **Implementasi saat ini (L102-106):**
  ```ts
  .validator((d) =>
    z
      .object({ mapsUrl: z.string().url().max(2000), website: z.string().max(500).optional() })
      .parse(d),
  )
  ```
- **Celah kritis yang ditemukan:**
  1. **Field `website` tidak divalidasi format URL**: Hanya dibatasi `.max(500).optional()` ([L104](../src/lib/autofill.functions.ts#L104)). Nilai tidak valid baru dibuang diam-diam oleh `isSafeExternalHttpUrl(website)` di [L154-173](../src/lib/autofill.functions.ts#L154-L173).
  2. **Respons Gateway AI & `JSON.parse(args)` tidak divalidasi Zod (Risiko Tinggi)**:
     - Pada [L223-225](../src/lib/autofill.functions.ts#L223-L225):
       ```ts
       const json = await ai.json();
       const args = json?.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
       const parsed = args ? JSON.parse(args) : {};
       ```
     - Jika LLM mengembalikan JSON terpotong/invalid, `JSON.parse(args)` akan melempar `SyntaxError` mentah yang tidak ditangani dengan ramah.
     - Jika LLM mengembalikan tipe yang salah (mis. `services: "Ganti Oli"` bukan `string[]`, `name: 123`, elemen array bukan string, atau string sangat panjang/kosong), hasil `parsed` langsung di-spread ke output (`return { ...parsed, website, ...links, resolvedUrl } as Record<string, string | string[] | undefined>` di [L227-230](../src/lib/autofill.functions.ts#L227-L230)).
     - Di klien ([`src/routes/dashboard.tsx`](../src/routes/dashboard.tsx#L300-L301)), validasi balik hanya `typeof r[k] === "string"` dan `Array.isArray(r[k])` — elemen di dalam array `services`/`benefits` tidak diperiksa apakah bertipe `string` dan tidak difilter dari string kosong/berlebihan.
  3. **Link hasil scraping HTML (`findLinks` & `cands`) tidak divalidasi dengan Zod**: [`findLinks`](../src/lib/autofill.functions.ts#L21-L31) dan kandidat `website` ([L141-149](../src/lib/autofill.functions.ts#L141-L149)) diambil dengan regex dari HTML mentah tanpa validasi URL terstruktur sebelum dikembalikan ke form bengkel.

---

## 2. Server Functions (`createServerFn`), SSR & Middleware

| Lokasi | Mekanisme Saat Ini | Celah & Rekomendasi Zod |
| :--- | :--- | :--- |
| [`src/lib/autofill.functions.ts`](../src/lib/autofill.functions.ts#L37-L98) (`resolveMapsLink`) | Input divalidasi Zod inline; cek domain Google Maps terpisah; output tanpa schema | Pindahkan ke shared schema `MapsUrlInputSchema` (dengan `.trim()` + `isAllowedGoogleMapsUrl`) dan validasi output `ResolvedMapsSchema` (termasuk range `lat`/`lng`). |
| [`src/lib/autofill.functions.ts`](../src/lib/autofill.functions.ts#L100-L231) (`autofillFromMaps`) | Input divalidasi Zod inline; output `ai.json()` + `JSON.parse(args)` tanpa schema | Validasi `AutofillInputSchema`, respons gateway AI, serta hasil `JSON.parse` menggunakan `AutofillOutputSchema` (`.safeParse` dengan `try/catch` JSON). |
| [`src/start.ts`](../src/start.ts#L6-L31) | Global `functionMiddleware: [attachSupabaseAuth]`, `requestMiddleware: [errorMiddleware, csrfMiddleware]` | Sudah memproteksi CSRF pada `serverFn`; tidak ada input payload langsung. |
| [`src/integrations/supabase/auth-middleware.ts`](../src/integrations/supabase/auth-middleware.ts#L34-L105) | Validasi env & header `Bearer <jwt>` secara manual (catatan: file bertanda *auto-generated* di L1) | Jangan diedit langsung karena bertanda generated; jika butuh validasi env/claims tambahan, lakukan di helper terpisah atau saat startup server. |
| [`src/server.ts`](../src/server.ts#L38-L45) (`isH3SwallowedErrorBody`) | `JSON.parse(body) as { unhandled?: unknown; message?: unknown }` dalam `try/catch` | Risiko rendah karena properti dicek dengan `=== true` dan `=== "HTTPError"`, tetapi dapat diperkuat dengan `z.object({ unhandled: z.literal(true), message: z.literal("HTTPError") }).safeParse(...)`. |

---

## 3. Route Search Params (`validateSearch`) & Params Dinamis

### Kompatibilitas Teknis TanStack Router v1.170.41 + Zod v3.25.76
Berdasarkan inspeksi langsung pada [`node_modules/@tanstack/router-core/dist/esm/router.js`](../node_modules/@tanstack/router-core/dist/esm/router.js#L869-L880) dan [`validators.d.ts`](../node_modules/@tanstack/router-core/dist/esm/validators.d.ts#L6-L45):
- `validateSearch` memeriksa `"~standard" in validateSearch` terlebih dahulu (Standard Schema), lalu `"parse" in validateSearch`, lalu `typeof validateSearch === "function"`.
- Zod `3.25.76` sudah mengekspor properti `"~standard"` ([`node_modules/zod/v3/types.d.ts`](../node_modules/zod/v3/types.d.ts#L54)).
- **Catatan Penting Perilaku Error ([`router.js`](../node_modules/@tanstack/router-core/dist/esm/router.js#L874))**: Jika Standard Schema mengembalikan `issues` (validasi gagal), TanStack Router **melempar `SearchParamError`** (yang akan jatuh ke `errorComponent` di [`src/routes/__root.tsx`](../src/routes/__root.tsx#L33-L55)). Oleh karena itu, seluruh schema Zod untuk `validateSearch` **wajib menggunakan `.catch(...)` / `.default(...)` per field** (atau fungsi `schema.safeParse` dengan fallback) agar parameter URL yang dimodifikasi manual oleh pengguna (mis. `/admin?tab=ngawur` atau `/auth?mode=xxx`) tetap *degrade gracefully* ke nilai aman.

### Pemetaan Seluruh Route

| Route & File | Search Params / Params Dinamis | Implementasi Saat Ini | Celah & Rekomendasi |
| :--- | :--- | :--- | :--- |
| `/admin` ([`src/routes/admin.tsx`](../src/routes/admin.tsx#L32-L33)) | Search: `tab`, `sub` | Memakai `parseAdminSearch(search)` manual di [`src/lib/admin-helpers.ts`](../src/lib/admin-helpers.ts#L296-L330). | `AdminSearchParams.sub` bertipe `string` longgar (`admin-helpers.ts:303`), sehingga [`admin.tsx`](../src/routes/admin.tsx#L209-L214) harus melakukan *narrowing* ulang untuk `activeArticlesSub`, `activeWorkshopsSub`, `activeReportsSub`. Ganti dengan schema Zod terstruktur (enum per tab + `.catch`). |
| `/artikel/` ([`src/routes/artikel.index.tsx`](../src/routes/artikel.index.tsx#L11-L20)) | Search: `q`, `category` | Cek `typeof search["q"] === "string"` dan `typeof search["category"] === "string"`. | Tidak ada batas panjang (`q` sangat panjang atau whitespace-only, `category` tidak divalidasi format slug). Pakai `z.object({ q: z.string().trim().max(120).optional().catch(undefined), category: z.string().trim().max(80).optional().catch(undefined) })`. |
| `/auth` ([`src/routes/auth.tsx`](../src/routes/auth.tsx#L12-L25)) | Search: `mode` | Cek manual `raw === "up" \|\| "forgot" \|\| "reset" \|\| "in"`. | Dapat disederhanakan & dijadikan reusable dengan `z.object({ mode: z.enum(["in", "up", "forgot", "reset"]).optional().catch(undefined) })`. |
| `/dashboard` ([`src/routes/dashboard.tsx`](../src/routes/dashboard.tsx#L59-L97)) | Search: `section`, `tab`, `sub` | Cek manual `VALID_SECTIONS`, alias legacy `tab: "profile"` → `"identity"` dan `tab: "articles"` → `"articles"`. | Pada [L94-95](../src/routes/dashboard.tsx#L94-L95), `sub` hanya menerima `"write"` dan membuang `"list"`, padahal `sub = "list"` dipakai di [L124, L446, L488](../src/routes/dashboard.tsx#L124). Rapikan dengan schema Zod + `.transform()` yang mempertahankan kompatibilitas backward link (`SiteHeader.tsx:211`). |
| `/` ([`src/routes/index.tsx`](../src/routes/index.tsx#L78-L107)) | Tidak ada `validateSearch` | Semua filter (`q`, `area`, `selectedService`, `selectedBenefit`, `promoOnly`, `openNowOnly`, `sortMode`, `currentPage`) disimpan di `useState` lokal ([L224-237](../src/routes/index.tsx#L224-L237), [L420](../src/routes/index.tsx#L420)). | Jika ingin mendukung URL filter yang dapat dibagikan (*shareable directory URL*), tambahkan `validateSearch` berbasis Zod (dengan `.catch` per field). |
| `/artikel/$id` ([`src/routes/artikel.$id.tsx`](../src/routes/artikel.$id.tsx#L21-L63)) | Params: `id` (UUID artikel) | Langsung query `eq("id", id)` di `loader` ([L26](../src/routes/artikel.$id.tsx#L26)) dan `useQuery` ([L62](../src/routes/artikel.$id.tsx#L62)). | Jika URL `/artikel/bukan-uuid` dibuka, Postgres mengembalikan error syntax UUID (`22P02`). `loader` menelan error (`L29-31`), lalu `useQuery` melempar error tanpa pesan 404 yang rapi. Validasi `z.string().uuid()` pada `params.parse` atau sebelum query. |
| `/bengkel/$slug` ([`src/routes/bengkel.$slug.tsx`](../src/routes/bengkel.$slug.tsx#L56-L111)) | Params: `slug` (slug bengkel) | Langsung query `eq("slug", slug)` di `loader` ([L61](../src/routes/bengkel.$slug.tsx#L61)) dan `useQuery` ([L110](../src/routes/bengkel.$slug.tsx#L110)). | Tidak memvalidasi format slug (`^[a-z0-9-]+$`) maupun panjang maksimum sebelum query ke Supabase. |

---

## 4. Form Input & Mutasi Client → Supabase (DB / RPC / Auth / Storage)

Karena aplikasi ini berkomunikasi langsung dengan Supabase dari browser (dengan perlindungan RLS & trigger DB), validasi sisi klien menggunakan Zod menjadi garda depan untuk mencegah payload cacat, URL berbahaya (`javascript:` / non-HTTP), atau error Postgres mentah yang membingungkan user.

### 4.1 Tabel Mutasi Database & RPC

| Modul & Lokasi | Operasi Supabase & Target | Field Input & Validasi Saat Ini | Celah & Risiko |
| :--- | :--- | :--- | :--- |
| **Profil Bengkel (Owner)**<br>[`src/routes/dashboard.tsx`](../src/routes/dashboard.tsx#L366-L437)<br>[`ProfileSections.tsx`](../src/components/dashboard/ProfileSections.tsx)<br>[`constants.ts`](../src/components/dashboard/constants.ts#L303-L374) | `workshops.update(...)` ([L399-425](../src/routes/dashboard.tsx#L399-L425)) | `name`, `address`, `area`, `services`, `benefits`, `maps_url`, `lat`, `lng`, `logo_url`, `organization_profile`, `description`, `phone`, `hours`, `website`, `instagram`, `facebook`, `youtube`, `tiktok`, `whatsapp`, `profile_article`, `promo_title`, `promo_text`. Hanya cek koordinat wajib bila `maps_url` diisi ([L390-396](../src/routes/dashboard.tsx#L390-L396)). | 1. Jika user mengosongkan `name`/`address`, kode diam-diam fallback ke `active.name`/`active.address` ([L402-403](../src/routes/dashboard.tsx#L402-L403)) tanpa pesan error.<br>2. `area` tidak divalidasi terhadap `WORKSHOP_AREAS`.<br>3. Normalizer sosmed di `constants.ts` bisa meloloskan input rusak/berbahaya: `normalizeInstagram`/`normalizeTikTok` mengembalikan string mentah `t` bila regex gagal ([L325, L337](../src/components/dashboard/constants.ts#L325)); `normalizeWebsite`/`Facebook`/`YouTube` menerima `https://javascript:...` atau string acak tanpa validasi URL; lalu dirender di `<a href={w[key]!}>` ([`SocialLinks.tsx`](../src/components/SocialLinks.tsx#L62)).<br>4. `cleanPhoneToWhatsapp` ([L306](../src/components/dashboard/constants.ts#L306)) langsung meloloskan string apapun yang diawali `https://wa.me/` tanpa cek angka.<br>5. Jika `isPromoActive = true` dan `promo_text` diisi tapi `promo_title` kosong, `promo_title` tersimpan `null` dan promo tidak muncul di halaman publik ([`bengkel.$slug.tsx`](../src/routes/bengkel.$slug.tsx#L267)).<br>6. Tidak ada batas panjang teks maupun batas jumlah chip di [`ChipInput.tsx`](../src/components/ChipInput.tsx#L23-L34). |
| **Pengajuan Bengkel Baru**<br>[`WorkshopApplicationPanel.tsx`](../src/components/dashboard/WorkshopApplicationPanel.tsx#L74-L110) | `workshop_applications.insert(...)` ([L83-94](../src/components/dashboard/WorkshopApplicationPanel.tsx#L83-L94)) | `workshop_name`, `area`, `address`, `phone`, `maps_url`, `lat`, `lng`, `notes`. Validasi manual hanya `!workshopName.trim() \|\| !address.trim()` ([L76](../src/components/dashboard/WorkshopApplicationPanel.tsx#L76)). | `area` tidak dicek terhadap `WORKSHOP_AREAS`; `phone` tidak divalidasi digit; `maps_url` tidak divalidasi `isAllowedGoogleMapsUrl`; `lat`/`lng` tidak dicek range; tidak ada batas panjang pada `workshop_name`, `address`, `notes`. |
| **Artikel (Owner)**<br>[`ArticleSection.tsx`](../src/components/dashboard/ArticleSection.tsx#L160-L247) | `articles.insert(...)` / `.update(...)` / `.delete()` ([L176-236](../src/components/dashboard/ArticleSection.tsx#L176-L236)) | `title`, `category_id`, `tags`, `content`, `cover_url`, `status` (`"draft" \| "pending"`). Cek manual hanya non-empty untuk `title`, `categoryId`, `content` ([L161-172](../src/components/dashboard/ArticleSection.tsx#L161-L172)). | `categoryId` tidak dicek UUID; `cover_url` tidak dicek URL valid/aman; `tags` hanya dibatasi jumlah (`maxTags = 10`) di [`TagInput.tsx`](../src/components/TagInput.tsx#L35), tanpa batas panjang per tag atau validasi payload array sebelum mutasi; `title` & `content` tanpa batas panjang. |
| **Moderasi & Edit Cepat Artikel (Admin)**<br>[`ArticleReviewSheet.tsx`](../src/components/admin/ArticleReviewSheet.tsx#L87-L158)<br>[`ArticleManagement.tsx`](../src/components/admin/ArticleManagement.tsx#L193-L239) | `articles.update(...)` / `.delete()` | `editTitle`, `editCategoryId`, `editContent`, `status`, `visibility`, `admin_note`. Cek manual `!editTitle.trim() \|\| !editContent.trim()` ([L88](../src/components/admin/ArticleReviewSheet.tsx#L88)) dan `isRejectionNoteValid(note)` ([L129](../src/components/admin/ArticleReviewSheet.tsx#L129)). | Tidak ada schema Zod terpadu yang memvalidasi aturan bersyarat (`status === "rejected"` wajib `admin_note`, `status === "published"` wajib `visibility`), serta format UUID `editCategoryId` saat tidak kosong. |
| **Kategori Artikel (Admin)**<br>[`ArticleManagement.tsx`](../src/components/admin/ArticleManagement.tsx#L750-L834) | `article_categories.insert(...)` / `.update(...)` / `.delete()` | `name`, `slug`, `sort_order`. Cek manual `!cleanName`, `!cleanSlug`, `Number.isInteger(order)` ([L753-758, L788-795](../src/components/admin/ArticleManagement.tsx#L753-L795)). | Tidak ada batas panjang `name`/`slug`, format regex slug, atau batas integer wajar untuk `sort_order` (mis. `>= 0`). |
| **Kelola Bengkel (Admin)**<br>[`WorkshopManagement.tsx`](../src/components/admin/WorkshopManagement.tsx#L319-L421) | `workshops.insert(...)` / `.update(...)` / `.delete()` ([L374-410](../src/components/admin/WorkshopManagement.tsx#L374-L410)) | `name`, `slug`, `area`, `address`, `maps_url`, `lat`, `lng`, `phone`, `whatsapp`, `hours`, `description`, `services`, `sort_order`, `is_active`. Cek manual non-empty + range `lat`/`lng` + `Number.isInteger(parsedOrder)` ([L327-344](../src/components/admin/WorkshopManagement.tsx#L327-L344)). | `area` tidak dicek terhadap `WORKSHOP_AREAS`; `maps_url` tidak dicek format URL Google Maps; `whatsapp` yang diawali `https://wa.me/` lolos tanpa validasi angka ([L348](../src/components/admin/WorkshopManagement.tsx#L348)) dan input WA yang tidak punya digit diam-diam menjadi `null` tanpa peringatan; tidak ada validasi batas panjang dan array `services`. |
| **Persetujuan Pengajuan (Admin RPC)**<br>[`WorkshopApplications.tsx`](../src/components/admin/WorkshopApplications.tsx#L110-L183) | `rpc("approve_workshop_application")` ([L133-137](../src/components/admin/WorkshopApplications.tsx#L133-L137)) & `workshop_applications.update` ([L167-170](../src/components/admin/WorkshopApplications.tsx#L167-L170)) | `_application_id`, `_lat`, `_lng`; serta `admin_note` saat reject (`isRejectionNoteValid`). | Parameter RPC tidak divalidasi UUID + range `lat`/`lng` sebelum dikirim. |
| **Penugasan Pemilik (Admin RPC)**<br>[`WorkshopOwners.tsx`](../src/components/admin/WorkshopOwners.tsx#L127-L177) | `rpc("assign_workshop_owner")` ([L129-132](../src/components/admin/WorkshopOwners.tsx#L129-L132)) | `_workshop_id`, `_email` (email atau string kosong untuk lepas). | Tidak ada validasi UUID `_workshop_id` dan format email (`z.string().email().or(z.literal(""))`) sebelum RPC dipanggil. |
| **Hak Akses Admin (Admin RPC)**<br>[`UserAccessManagement.tsx`](../src/components/admin/UserAccessManagement.tsx#L149-L170) | `rpc("set_admin_role")` ([L152-155](../src/components/admin/UserAccessManagement.tsx#L152-L155)) | `_target_user_id`, `_grant`. | Tidak ada validasi `z.string().uuid()` pada `_target_user_id` dan `z.boolean()` pada `_grant`. |
| **Pengaturan Situs (Admin)**<br>[`SiteSettingsManagement.tsx`](../src/components/admin/SiteSettingsManagement.tsx#L38-L62) | `site_settings.upsert(...)` ([L47-51](../src/components/admin/SiteSettingsManagement.tsx#L47-L51)) | `secretariat_whatsapp`. Cek manual `!digits \|\| digits.length < 8` ([L41](../src/components/admin/SiteSettingsManagement.tsx#L41)). | Tidak ada batas maksimum panjang digit (standar E.164 maks. 15 digit) dan tidak ada schema key-value `site_settings`. |
| **Analitik Publik**<br>[`src/lib/analytics.ts`](../src/lib/analytics.ts#L15-L24) | `analytics_events.insert(...)` ([L16-23](../src/lib/analytics.ts#L16-L23)) | `eventType`, `workshopId`, `articleId`. | Secara tipe TS, `workshopId` dan `articleId` sama-sama opsional, padahal constraint DB (`0013_production_rls_and_indexes.sql:35-36`) **mewajibkan minimal salah satu tidak null** dan harus UUID valid. Karena error ditelan `.then(() => undefined)`, pemanggilan invalid gagal diam-diam. |

### 4.2 Autentikasi, Kata Sandi & Upload File

| Modul & Lokasi | Mekanisme Saat Ini | Celah & Rekomendasi Zod |
| :--- | :--- | :--- |
| **Auth Login / Register / Forgot / Reset**<br>[`src/routes/auth.tsx`](../src/routes/auth.tsx#L69-L111) | Hanya mengandalkan atribut HTML (`required`, `type="email"`, `minLength={6}`) di [L161, L169-173, L193-198, L205-211](../src/routes/auth.tsx#L161-L211) dan cek manual `password !== confirmPassword` pada mode `reset` ([L95](../src/routes/auth.tsx#L95)). | Pada mode `up`, `name` dan `email` tidak di-`.trim()` atau divalidasi format/panjang di JS sebelum `signUp`; validasi error tidak tampil per-field melainkan hanya error mentah dari Supabase Auth (`toast.error(error.message)`). |
| **Ubah Kata Sandi (Dashboard)**<br>[`AccountPasswordSection.tsx`](../src/components/dashboard/AccountPasswordSection.tsx#L19-L42) | Cek manual `newPassword.length < 6` dan `newPassword !== confirmPassword` ([L21-28](../src/components/dashboard/AccountPasswordSection.tsx#L21-L28)). | Tidak ada batas panjang maksimum (mis. 72/128 karakter) atau schema shared bersama mode `reset` di `/auth`. |
| **Upload Cover & Logo**<br>[`src/lib/storage.ts`](../src/lib/storage.ts#L22-L167)<br>[`ImageUploader.tsx`](../src/components/ImageUploader.tsx)<br>[`WorkshopLogoUploader.tsx`](../src/components/WorkshopLogoUploader.tsx) | Cek manual `userId.trim()`, `workshopId.trim()`, `ALLOWED_MIME_TYPES.includes(file.type)`, dan `file.size > MAX_*` (`5MB` untuk cover, `2MB` untuk logo). | 1. `userId` dan `workshopId` tidak divalidasi UUID, padahal RLS Storage (`0009:22,68`) membandingkan segmen folder pertama dengan `auth.uid()::text` dan `workshops.id::text`.<br>2. Di `uploadArticleCover` ([L43](../src/lib/storage.ts#L43)), `fileExt` diambil langsung dari `file.name.split(".").pop()` tanpa whitelist `["jpg","jpeg","png","webp"]`.<br>3. `deleteArticleCover` ([L77-92](../src/lib/storage.ts#L77-L92)) hanya mencari substring `/article-covers/` tanpa memvalidasi bahwa string tersebut benar-benar URL HTTP(S) Supabase Storage. |

---

## 5. Respons Eksternal, JSON, LocalStorage, Env & Parsing URL

| Kategori & Lokasi | Kondisi Saat Ini | Celah & Rekomendasi |
| :--- | :--- | :--- |
| **`JSON.parse` — AI Gateway**<br>[`src/lib/autofill.functions.ts`](../src/lib/autofill.functions.ts#L223-L225) | `const json = await ai.json(); const args = json?.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments; const parsed = args ? JSON.parse(args) : {};` | **Risiko tinggi**: tidak ada schema untuk respons gateway maupun hasil `JSON.parse(args)`. Wajib dibungkus helper `safeJsonParse` + schema Zod. |
| **`JSON.parse` — SSR Error Normalization**<br>[`src/server.ts`](../src/server.ts#L38-L45) | `JSON.parse(body) as { unhandled?: unknown; message?: unknown }` dalam `try/catch`. | Aman secara runtime, namun dapat diganti `z.object({ unhandled: z.literal(true), message: z.literal("HTTPError") }).safeParse(...)`. |
| **Environment Variables**<br>[`src/integrations/supabase/client.ts`](../src/integrations/supabase/client.ts#L60-L72)<br>[`auth-middleware.ts`](../src/integrations/supabase/auth-middleware.ts#L36-L47)<br>[`autofill.functions.ts`](../src/lib/autofill.functions.ts#L111-L114)<br>[`wrangler.jsonc`](../wrangler.jsonc#L17-L40) | Pengecekan manual truthiness (`!SUPABASE_URL \|\| !SUPABASE_PUBLISHABLE_KEY`, `!apiKey`). | `SUPABASE_URL` tidak divalidasi sebagai URL `https://` valid; tidak ada parser env terpusat (`z.object({ VITE_SUPABASE_URL: z.string().url(), ... })`) untuk mencegah salah konfigurasi preview vs produksi. *(Catatan: `client.ts` & `auth-middleware.ts` bertanda auto-generated, sehingga validasi env tambahan sebaiknya ditaruh di helper/test build check atau script pre-deploy.)* |
| **Storage & `postMessage`**<br>[`previewAuthStorage.ts`](../src/integrations/supabase/previewAuthStorage.ts#L63-L112) | Menggunakan `localStorage` dan `window.addEventListener("message")` dengan cek `editorOrigins`, `d.type === RESULT`, `d.requestId === requestId`, `typeof res.value === "string"`. | Sudah cukup ketat dan file bertanda auto-generated (`L1`). Tidak menjadi prioritas perubahan. |
| **Parsing & Keamanan URL**<br>[`src/lib/url-safety.ts`](../src/lib/url-safety.ts#L54-L74)<br>[`src/lib/maps.ts`](../src/lib/maps.ts#L57-L186)<br>[`src/lib/youtube.ts`](../src/lib/youtube.ts#L6-L43)<br>[`src/components/MarkdownView.tsx`](../src/components/MarkdownView.tsx#L42-L59) | 1. `url-safety.ts` punya `isAllowedGoogleMapsUrl` & `isSafeExternalHttpUrl` (anti-SSRF).<br>2. `maps.ts` punya `getSafeGoogleMapsUrl` ([L88-93](../src/lib/maps.ts#L88-L93)) yang hanya cek `/^https?:\/\//i`, dan `businessMapsUrl` ([L70](../src/lib/maps.ts#L70)) mengembalikan `mapsUrl.trim()` mentah tanpa cek protokol.<br>3. `youtube.ts` validasi regex ID 11-karakter sangat baik. | **`businessMapsUrl` berisiko `javascript:` URI** bila `maps_url` di DB berisi skema non-HTTP! `getSafeGoogleMapsUrl` juga meloloskan domain non-Google-Maps (`https://evil.com`). Integrasikan `isAllowedGoogleMapsUrl` / `isSafeExternalHttpUrl` ke dalam validator Zod dan helper `maps.ts`. |

---

## 6. Sinkronisasi dengan Database Schema & RPC

Berdasarkan [`src/integrations/supabase/types.ts`](../src/integrations/supabase/types.ts#L10-L414) dan migrasi di [`drizzle/migrations/`](../drizzle/migrations/):

| Entitas / Enum DB | Batasan & Tipe di Database | Sumber Schema / Migrasi | Implikasi Aturan Zod |
| :--- | :--- | :--- | :--- |
| `app_role` | Enum: `'admin' \| 'member'` | [`types.ts`](../src/integrations/supabase/types.ts#L407), [`0000_migration.sql`](../drizzle/migrations/0000_migration.sql#L1) | `z.enum(["admin", "member"])` |
| `article_status` | Enum: `'draft' \| 'pending' \| 'published' \| 'rejected'` | [`types.ts`](../src/integrations/supabase/types.ts#L408), [`0007_*.sql`](../drizzle/migrations/0007_article_draft_and_owner_management.sql#L3) | Trigger `guard_article_status` ([`0009_*.sql`](../drizzle/migrations/0009_admin_security_and_integrity.sql#L177-L195)) memaksa non-admin ke `'draft' \| 'pending'` (selain itu dipaksa `'pending'`), dan mereset `published_at = null` jika status keluar dari `'published'`. Gunakan schema terpisah untuk **Author** (`"draft" \| "pending"`) vs **Admin Moderasi** (`"pending" \| "published" \| "rejected"`). |
| `article_visibility` | Enum: `'public' \| 'members'` | [`types.ts`](../src/integrations/supabase/types.ts#L409), [`0000_migration.sql`](../drizzle/migrations/0000_migration.sql#L3) | `z.enum(["public", "members"])` |
| `workshops` | `name`, `slug` (unique), `address`, `area` (default `'Kota Malang'`), `lat`, `lng` (`NOT NULL`); `services`, `benefits` (`text[] NOT NULL default '{}'`); `is_active` (`boolean NOT NULL default true`); `sort_order` (`int` nullable); kolom kontak/sosmed/promo/cerita nullable. | [`types.ts`](../src/integrations/supabase/types.ts#L206-L298), [`0000`–`0010`](../drizzle/migrations/0010_admin_phase2_operations.sql#L10-L11) | `name`/`address`/`slug` wajib non-empty; `area` divalidasi `z.enum(WORKSHOP_AREAS)`; `lat` `[-90, 90]` & `lng` `[-180, 180]`; `sort_order` `z.number().int().nullable()`; sosmed & website wajib URL `http(s)` aman; `whatsapp` dinormalisasi ke `https://wa.me/62...` dengan digit 8–15; jika promo aktif, `promo_title` wajib diisi. |
| `articles` | `workshop_id` (uuid NOT NULL), `author_id` (uuid NOT NULL), `title` (NOT NULL), `content` (NOT NULL), `category_id` (uuid nullable FK), `tags` (`text[] NOT NULL default '{}'`), `cover_url` (nullable), `admin_note` (nullable). | [`types.ts`](../src/integrations/supabase/types.ts#L104-L166), [`0005_*.sql`](../drizzle/migrations/0005_article_categories_tags_fts.sql#L48-L50) | `workshop_id` & `author_id` wajib UUID; `category_id` wajib UUID saat submit oleh penulis (opsional/nullable saat edit ringan admin); `tags` maks. 10 item, masing-masing non-empty & panjang terbatas; `cover_url` URL `https?://` valid atau `null`. |
| `article_categories` | `name` (NOT NULL unique), `slug` (NOT NULL unique), `sort_order` (`int NOT NULL default 0`). | [`types.ts`](../src/integrations/supabase/types.ts#L80-L103), [`0005_*.sql`](../drizzle/migrations/0005_article_categories_tags_fts.sql#L2-L8) | `name` 2–60 karakter; `slug` regex `^[a-z0-9]+(?:-[a-z0-9]+)*$`; `sort_order` `z.number().int().min(0)`. |
| `workshop_applications` | `applicant_id` (uuid NOT NULL), `workshop_name` (NOT NULL), `address` (NOT NULL), `area` (NOT NULL), `status` CHECK `('pending', 'approved', 'rejected')`, `lat`/`lng` (double precision nullable). | [`types.ts`](../src/integrations/supabase/types.ts#L317-L375), [`0011_*.sql`](../drizzle/migrations/0011_admin_phase3_onboarding_and_moderation.sql#L4-L19) | `applicant_id` UUID; `area` `z.enum(WORKSHOP_AREAS)`; `lat`/`lng` nullable dalam range koordinat; `maps_url` nullable dengan `isAllowedGoogleMapsUrl`. |
| `site_settings` | `key` (PK text), `value` (text NOT NULL). | [`types.ts`](../src/integrations/supabase/types.ts#L299-L316), [`0010_*.sql`](../drizzle/migrations/0010_admin_phase2_operations.sql#L54-L58) | Discriminated/keyed schema per `key`, mis. `secretariat_whatsapp` wajib digit `62...` panjang 8–15 karakter. |
| `analytics_events` | `event_type` CHECK `('workshop_view', 'whatsapp_click', 'directions_click', 'article_view')`; CHECK `(workshop_id is not null or article_id is not null)`. | [`types.ts`](../src/integrations/supabase/types.ts#L41-L79), [`0012_*.sql`](../drizzle/migrations/0012_admin_phase4_audit_and_analytics.sql#L211-L217), [`0013_*.sql`](../drizzle/migrations/0013_production_rls_and_indexes.sql#L32-L36) | Gunakan `z.object(...).refine(d => Boolean(d.workshopId \|\| d.articleId))` dengan `z.string().uuid().optional()`. |
| RPCs | `approve_workshop_application(_application_id, _lat, _lng)`<br>`assign_workshop_owner(_workshop_id, _email)`<br>`set_admin_role(_target_user_id, _grant)` | [`types.ts`](../src/integrations/supabase/types.ts#L380-L405), [`0009`](../drizzle/migrations/0009_admin_security_and_integrity.sql#L121), [`0010`](../drizzle/migrations/0010_admin_phase2_operations.sql#L17), [`0011`](../drizzle/migrations/0011_admin_phase3_onboarding_and_moderation.sql#L41) | Validasi argumen sebelum `.rpc(...)` agar invalid UUID / invalid email / koordinat di luar batas tertangkap sebelum request jaringan. |

---

## 7. Matriks Prioritas Implementasi

### Prioritas Tinggi (Keamanan, Integritas Data & Pencegahan Crash)
1. **Validasi AI Output & `JSON.parse` di `autofillFromMaps`** ([`src/lib/autofill.functions.ts`](../src/lib/autofill.functions.ts#L100-L231))
   - *Alasan*: Satu-satunya boundary eksternal non-deterministik (respons LLM). JSON rusak dapat menyebabkan crash `SyntaxError`, dan tipe field acak dapat merusak state form dashboard.
   - *Aksi*: Buat `AutofillInputSchema` (termasuk validasi `website` dengan `isSafeExternalHttpUrl` dan `mapsUrl` dengan `isAllowedGoogleMapsUrl`), `AiGatewayResponseSchema`, serta `AutofillToolArgsSchema` untuk memvalidasi hasil `JSON.parse(args)` secara aman (`.safeParse()` + fallback/sanitasi per field), termasuk `ResolvedMapsOutputSchema` di `resolveMapsLink`.
2. **Validasi Profil Bengkel Owner & Admin (`workshops` insert/update)** ([`src/routes/dashboard.tsx`](../src/routes/dashboard.tsx#L399-L425), [`WorkshopManagement.tsx`](../src/components/admin/WorkshopManagement.tsx#L319-L389), [`constants.ts`](../src/components/dashboard/constants.ts#L303-L374), [`maps.ts`](../src/lib/maps.ts#L57-L93))
   - *Alasan*: Mencegah XSS/open-redirect via `javascript:` URI di kolom `website`, `instagram`, `facebook`, `youtube`, `tiktok`, `maps_url`; mencegah silent fallback `name`/`address` saat user mengosongkan input; mencegah `area` di luar daftar resmi dan promo tanpa judul.
   - *Aksi*: Perketat normalizer URL agar hanya menerima `http:`/`https:` (lewat `isSafeExternalHttpUrl` & `isAllowedGoogleMapsUrl`), validasi `whatsapp` (8–15 digit), `area` (`WORKSHOP_AREAS`), `lat`/`lng`, serta jalankan `WorkshopUpdateSchema` / `AdminWorkshopSchema` sebelum mutasi Supabase.
3. **Validasi Artikel (Author & Admin Moderasi)** ([`ArticleSection.tsx`](../src/components/dashboard/ArticleSection.tsx#L160-L226), [`ArticleReviewSheet.tsx`](../src/components/admin/ArticleReviewSheet.tsx#L87-L158))
   - *Alasan*: Menjamin konsistensi status/visibility/admin_note (wajib catatan saat `rejected`), validitas UUID `category_id`, URL `cover_url`, serta batas wajar `title`, `content`, dan `tags`.
4. **Validasi Pengajuan Bengkel Baru (`workshop_applications`)** ([`WorkshopApplicationPanel.tsx`](../src/components/dashboard/WorkshopApplicationPanel.tsx#L74-L110))
   - *Alasan*: Data input publik/pendaftar baru yang akan dipromosikan langsung ke tabel `workshops` oleh RPC `approve_workshop_application`.

### Prioritas Sedang (UX Konsisten, Route Safety & Integritas Operasional)
5. **Route `validateSearch` & Params Dinamis** ([`admin.tsx`](../src/routes/admin.tsx#L33), [`artikel.index.tsx`](../src/routes/artikel.index.tsx#L17), [`auth.tsx`](../src/routes/auth.tsx#L19), [`dashboard.tsx`](../src/routes/dashboard.tsx#L76), [`artikel.$id.tsx`](../src/routes/artikel.$id.tsx#L22), [`bengkel.$slug.tsx`](../src/routes/bengkel.$slug.tsx#L57))
   - *Alasan*: Memanfaatkan dukungan Standard Schema bawaan TanStack Router `1.170.41` + `.catch(...)` agar URL invalid tidak error, sekaligus mencegah query DB sia-sia dengan non-UUID pada `/artikel/$id`.
6. **Validasi Auth & Password Forms** ([`auth.tsx`](../src/routes/auth.tsx#L69-L111), [`AccountPasswordSection.tsx`](../src/components/dashboard/AccountPasswordSection.tsx#L19-L42))
   - *Alasan*: Memberi pesan error validasi berbahasa Indonesia yang konsisten sebelum memanggil Supabase Auth API (email trim/format, nama min/max pada registrasi, password min 6 & max 128, konfirmasi password).
7. **Validasi Upload File Storage & Parameter RPC Admin** ([`src/lib/storage.ts`](../src/lib/storage.ts#L22-L167), [`WorkshopOwners.tsx`](../src/components/admin/WorkshopOwners.tsx#L129), [`WorkshopApplications.tsx`](../src/components/admin/WorkshopApplications.tsx#L133), [`UserAccessManagement.tsx`](../src/components/admin/UserAccessManagement.tsx#L152), [`SiteSettingsManagement.tsx`](../src/components/admin/SiteSettingsManagement.tsx#L38))
   - *Alasan*: Validasi UUID folder (`userId`/`workshopId`), whitelist ekstensi file, validasi UUID & email sebelum RPC, serta panjang maksimum digit `secretariat_whatsapp`.

### Prioritas Rendah (Defense-in-Depth & Observability)
8. **Validasi Input `trackEvent` (`analytics_events`)** ([`src/lib/analytics.ts`](../src/lib/analytics.ts#L15-L24))
   - *Alasan*: Memastikan constraint DB (`workshopId` atau `articleId` wajib UUID valid) terpenuhi sebelum request network terkirim.
9. **Validasi `site_settings`, `article_categories`, dan Env Startup / `server.ts`** ([`ArticleManagement.tsx`](../src/components/admin/ArticleManagement.tsx#L750-L813), [`src/server.ts`](../src/server.ts#L38-L45))
   - *Alasan*: Menyatukan pola validasi seluruh entitas admin dan memudahkan pengujian unit.

---

## 8. Rekomendasi Arsitektur Shared Schemas (`src/lib/`)

Agar schema Zod menjadi *single source of truth* antara form React, server functions (`createServerFn`), route `validateSearch`, dan unit test Vitest (`src/test/`):

1. **Struktur Direktori Schema Terpusat (`src/lib/schemas/`)**:
   - `src/lib/schemas/common.ts`: primitif bersama (`UuidSchema`, `SafeHttpUrlSchema` berbasis `isSafeExternalHttpUrl`, `GoogleMapsUrlSchema` berbasis `isAllowedGoogleMapsUrl`, `WorkshopAreaSchema` berbasis `WORKSHOP_AREAS`, `CoordinatePairSchema`, `WhatsappPhoneSchema`, `SlugSchema`, `YouTubeUrlSchema` berbasis `isValidYouTubeUrl`).
   - `src/lib/schemas/workshop.ts`: `WorkshopProfileUpdateSchema` (owner), `AdminWorkshopFormSchema` (admin CRUD), `WorkshopApplicationSchema`, `WorkshopOwnerAssignSchema`.
   - `src/lib/schemas/article.ts`: `ArticleAuthorSubmitSchema`, `ArticleAdminQuickEditSchema`, `ArticleModerationSchema` (dengan `.superRefine()` mewajibkan `admin_note` saat `rejected`), `ArticleCategorySchema`.
   - `src/lib/schemas/auth.ts`: `LoginSchema`, `RegisterSchema`, `ForgotPasswordSchema`, `ResetPasswordSchema`, `ChangePasswordSchema`.
   - `src/lib/schemas/autofill.ts`: `ResolveMapsInputSchema`, `ResolvedMapsOutputSchema`, `AutofillInputSchema`, `AiGatewayResponseSchema`, `AutofillOutputSchema`.
   - `src/lib/schemas/routes.ts`: `AdminSearchSchema`, `DashboardSearchSchema`, `ArticlesSearchSchema`, `AuthSearchSchema` (semuanya memakai `.catch(...)` agar kompatibel dengan TanStack Router `validateSearch` tanpa melempar `SearchParamError`), plus `ArticleIdParamSchema` & `WorkshopSlugParamSchema`.
   - `src/lib/schemas/admin.ts`: `SetAdminRoleSchema`, `ApproveApplicationSchema`, `SiteSettingWhatsappSchema`, `AnalyticsEventSchema`, `UploadParamsSchema`.

2. **Pola Integrasi di Klien & Server**:
   - **Form / Mutasi Client**: Buat helper kecil `validateWithSchema(schema, data)` yang mengembalikan `{ ok: true, data } | { ok: false, fieldErrors, firstMessage }` sehingga komponen bisa langsung menampilkan `toast.error(firstMessage)` maupun error per-field tanpa `try/catch` berulang.
   - **Server Functions (`createServerFn`)**: Kirim schema langsung ke `.validator(Schema)` (didukung oleh `@tanstack/react-start@1.168.60` melalui Standard Schema), atau `.validator((d) => Schema.parse(d))` bila perlu transformasi khusus.
   - **Route `validateSearch`**: Gunakan `validateSearch: SearchSchema` secara langsung **hanya jika** seluruh field memiliki `.catch(...)` / `.default(...)`, atau bungkus dengan `SearchSchema.parse(search)` yang seluruh propertinya punya `.catch(...)`.
   - **Pengujian (`src/test/`)**: Setiap file schema di `src/lib/schemas/` dapat diuji unit secara murni di Vitest (`npm run test`) untuk kasus batas (XSS `javascript:` URL, koordinat ekstrem, JSON AI rusak, status artikel non-admin, parameter URL korup) tanpa ketergantungan jaringan atau browser.
