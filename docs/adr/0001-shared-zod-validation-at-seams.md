---
status: accepted
---

# Shared Zod Validation at Seams

Aplikasi menulis langsung dari klien ke Supabase (dilindungi RLS, trigger DB, dan RPC) serta hanya memiliki dua server function (`resolveMapsLink` dan `autofillFromMaps`), sehingga seluruh validasi dan normalisasi domain dipusatkan dalam shared schemas Zod (`src/lib/schemas/`) dengan satu interface seragam (`{ ok, data } | { ok, message, fieldErrors }`), alih-alih membangun lapisan REST API proxy baru atau menambah library form seperti `react-hook-form`.

## Considered Options

- **Memusatkan shared schemas Zod (`src/lib/schemas/`) di klien, server functions, dan route `validateSearch`** (dipilih): menjaga arsitektur Supabase direct-client + TanStack Start tetap ringan sambil menghilangkan duplikasi aturan validasi dan normalisasi URL/WhatsApp.
- **Menambah lapisan server function / REST proxy untuk seluruh mutasi CRUD**: menambah latensi, kompleksitas deployment Cloudflare Worker, dan menduplikasi proteksi yang sudah ditangani oleh RLS & trigger PostgreSQL.
- **Mengadopsi `react-hook-form` + `@hookform/resolvers/zod`**: menambah dependensi baru dan memerlukan penulisan ulang state form yang sudah terintegrasi di komponen dashboard dan admin.

## Consequences

- Setiap form dan handler mutasi wajib melewati modul schema di `src/lib/schemas/` sebelum memanggil Supabase, server function, atau helper URL publik (`src/lib/maps.ts`).
- Validasi route (`validateSearch` dan param dinamis) memakai schema yang sama dengan `.catch(...)` per field agar URL korup tidak melempar `SearchParamError` dan param non-UUID tidak memukul Postgres.
