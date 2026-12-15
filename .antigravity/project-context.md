# SIPATEL — Project Context & Architecture Reference

> **Sistem Informasi Persatuan Pensiunan Telkom (P2TEL)**
> Dokumen acuan arsitektur codebase Next.js SIPATEL. Dibuat melalui analisis menyeluruh terhadap source code, konfigurasi, skema Prisma, migrasi SQL Supabase, dan dokumen audit eksisting.

---

## 1. Tech Stack & Konfigurasi

### Core Stack
- **Framework:** Next.js `16.1.6` (App Router, `output: 'standalone'`)
- **UI & Runtime:** React `19.2.1`, TypeScript `5.8.3` (`strict: true`, path alias `@/*`)
- **Styling & Komponen:** Tailwind CSS `4.1.17` (`@tailwindcss/postcss`), shadcn/ui + ReUI + Radix UI (`radix-ui`), Metronic 9 base template (`Demo1Layout`), Lucide Icons & KeenIcons, `sonner` (toast)
- **State & Data Fetching:** TanStack React Query `5.90.21`, TanStack React Table `8.21.3`
- **Forms & Validasi:** `react-hook-form` `7.58.0`, `@hookform/resolvers`, `zod` `3.25.67` (dipakai terutama di auth/user-management; modul domain banyak memakai validator custom di `lib/utils/*-validation.ts`)
- **Charts & Utilitas:** `recharts`, `apexcharts` / `react-apexcharts`, `xlsx` (import/export Excel), `date-fns`, `leaflet` / `react-leaflet`, `i18next` / `react-i18next`, `nodemailer`, `bcrypt`
- **Authentication:** `next-auth` `4.24.11` (JWT session strategy, maxAge 24 jam, `PrismaAdapter`, CredentialsProvider + GoogleProvider)
- **Database & Storage (Arsitektur Hybrid):**
  - **PostgreSQL (Supabase)** sebagai single database fisik.
  - **Prisma ORM `6.19.x`** (`DATABASE_URL` pooler 6543 + `DIRECT_URL` 5432) — **khusus** untuk 9 tabel auth/RBAC/system (`User`, `UserRole`, `UserPermission`, `UserRolePermission`, `Account`, `Session`, `VerificationToken`, `SystemLog`, `SystemSetting`).
  - **Supabase JS Client `@supabase/supabase-js` `2.98.0`** — untuk seluruh tabel bisnis domain (`anggota`, `dana_kematian`, dll.) dan **Supabase Storage** (bucket private `anggota` dan `dana-kematian`).
- **Testing & Quality:**
  - Unit test native Node/TSX: `npm test` (`tsx --test lib/utils/*.test.ts lib/server/*.test.ts lib/config/*.test.ts lib/workflow/*.test.ts lib/*.test.ts`)
  - Linter & Formatter: ESLint 9 (`eslint-config-next`, `prettier`), Prettier 3 (`singleQuote`, `semi`, `trailingComma: all`, `printWidth: 80`, `@ianvs/prettier-plugin-sort-imports`, `prettier-plugin-tailwindcss`).

### Konfigurasi Environment Penting
Lihat `.env.example` dan `.env.staging.local.example`:
- **Database:** `DATABASE_URL`, `DIRECT_URL`
- **Supabase:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (wajib untuk API server & storage)
- **Auth:** `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- **Storage Legacy / S3:** `STORAGE_*` (DigitalOcean Spaces / AWS S3 client di `lib/s3-client.ts`, sementara dokumen anggota & dakem utama memakai Supabase Storage via `lib/supabase-storage.ts`)
- **Email & Captcha:** `SMTP_*`, `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`, `RECAPTCHA_SECRET_KEY`
- **Maintenance Mode:** `MAINTENANCE_MODE` (`true`/`false`), `MAINTENANCE_BYPASS_TOKEN` (cookie httpOnly 30 hari via `/?bypass=<TOKEN>`)

### Scripts Penting (`package.json`)
- Dev/Build: `npm run dev`, `npm run build`, `npm run build:staging`, `npm run lint`, `npm test`
- Staging runner (aman dengan safety guard): `npm run staging:verify`, `staging:db:empty-check`, `staging:prisma:push`, `staging:seed:accounts`, `staging:seed:data`, `staging:security`, `staging:sql`, `staging:reset`, `staging:review`

---

## 2. Struktur Direktori & Arsitektur

```text
├── app/
│   ├── layout.tsx                   # Root providers: Query, Auth, Settings, UISettings, Theme, I18n, Tooltips, Modules
│   ├── (auth)/                      # Halaman publik auth: signin, signup, reset-password, change-password, verify-email
│   ├── (protected)/                 # Dilindungi session (Demo1Layout) — ~40 halaman bisnis aktif
│   │   ├── page.tsx                 # Dashboard SIPATEL (overview, charts, monitoring, activity feed)
│   │   ├── keanggotaan/             # Pengelolaan data, pendaftaran, perubahan data, rekening, kepengurusan,
│   │   │                            # pemberhentian pengurus, entry meninggal dunia, pengakhiran, pewarisan NIK, history
│   │   ├── mutasi-cabang/           # Workflow pengajuan mutasi cabang antar-cabang
│   │   ├── pelayanan/               # Dana Kematian (aktif), Dana Sosial (menu disembunyikan, route aktif)
│   │   ├── keuangan/                # Laporan keuangan (arus kas, dakem, dansos, laba-rugi, neraca, ringkasan, periode, sumbangan, iuran) — menu sidebar saat ini di-comment
│   │   ├── surat-elektronik/        # Surat & agenda surat — menu sidebar saat ini di-comment
│   │   ├── audit-trail/             # Riwayat aktivitas terpusat (audit_log) + ekspor CSV
│   │   └── user-management/         # Users, Roles, Permissions, Account, Settings, Notification Routing
│   ├── api/                         # ~105 Next.js Route Handlers (REST JSON)
│   ├── maintenance/                 # Halaman penangguhan layanan statis (tanpa DB/auth)
│   ├── unauthorized/                # Halaman akses ditolak (403 UI)
│   ├── components/                  # Layout Metronic (`layouts/demo1`), partials (topbar, notifications, chat, dialogs)
│   └── models/                      # Type definitions untuk model Prisma (`user.ts`, `system.ts`)
├── components/                      # Komponen domain & UI reusable
│   ├── anggota/                     # Form, modal detail, approval, import/export Excel, wariskan NIK, diff table, timeline
│   ├── dana-kematian/               # Workspace dokumen, verifikasi PP, stepper timeline, claim reassign, config, laporan periode
│   ├── dana-sosial/ & pembayaran/   # Modal CRUD & verifikasi
│   ├── rbac/                        # `PageGuard`, `PermissionGuard`, `ProtectedRoute`
│   ├── ui/                          # shadcn/ReUI primitives + DataGrid + FileUpload + PhaseProgressBar
│   └── ui-settings/                 # Panel kustomisasi UI
├── config/
│   ├── menu.config.tsx              # Definisi sidebar menu + permission gate per item
│   └── general.config.ts / settings.config.ts / types.ts
├── hooks/                           # Generic UI/browser hooks (`use-wilayah`, `use-file-upload`, `use-recaptcha-v2`, dll.)
├── lib/
│   ├── prisma.ts                    # Singleton PrismaClient
│   ├── supabase.ts                  # Client anon (legacy) + seluruh TS interfaces/enums domain (~1100 baris)
│   ├── supabase-storage.ts          # `supabaseAdmin` (service-role client) + upload/delete storage helpers
│   ├── supabase-actor.ts            # `getActorClient()` — service-role client + header aktor (`x-app-user-*`) untuk trigger audit_log
│   ├── rbac.ts / rbac-server.ts / api-guard.ts / auth.ts  # RBAC constants, helpers, server guards
│   ├── permissions/dana-kematian.ts # Permission & role helper khusus Dana Kematian (PC/PP/Ketua I/II)
│   ├── server/                      # Service & guard layer server-side (`anggota-service`, `anggota-scope`,
│   │                                # `anggota-kematian-service`, `anggota-rekening-service`, `kepengurusan-service`,
│   │                                # `pengakhiran-keanggotaan-service`, `audit-service`, `audit-mask`,
│   │                                # `create-notification`, `dakem-enforcement`, `dakem-claim-rules`, `dakem-config`,
│   │                                # `dakem-create-payload`, `dakem-verify-map`, `dakem-visibility`,
│   │                                # `upload-guard`, `user-management-guard`)
│   ├── workflow/                    # State machine & status config (Dana Kematian, Mutasi Cabang, Pengakhiran, Kepengurusan)
│   ├── config/                      # Konfigurasi berkas & dokumen Dana Kematian
│   ├── utils/                       # Pure logic, validators, kalkulator tarif/durasi, `signed-file-url.ts` + unit tests
│   └── hooks/                       # TanStack Query hooks per modul (`use-anggota-api`, `use-dana-kematian-api`, `use-rbac`, dll.)
├── providers/                       # React Context providers global
├── services/                        # `send-email.ts` (Nodemailer), `system-log.ts` (Prisma SystemLog + bridge ke `audit_log`)
├── prisma/                          # `schema.prisma`, `seed.js`, `setup.js`, `data/`
├── supabase/migrations/             # ~50 file SQL migration domain (001–044 + 20260513–20260520)
├── scripts/                         # Script verifikasi phase 0/1/2, staging bootstrap/seed/smoke, production SQL runner
└── docs/                            # Dokumentasi bisnis, RBAC, panduan verifikasi, audit per fitur
```

### Alur Request & Proteksi Berlapis
1. **`middleware.ts`**:
   - Mengecek `MAINTENANCE_MODE === 'true'` terlebih dahulu (redirect halaman ke `/maintenance`, API selain `/api/health` → `503 JSON`, bypass via cookie `maintenance_bypass`).
   - Melindungi seluruh path kecuali `/api/auth`, `/signin`, `/signup`, `/reset-password`, `/verify-email`, `/unauthorized`, dan static assets menggunakan `next-auth/middleware` (`withAuth`).
2. **Auth & Session (`app/api/auth/[...nextauth]/auth-options.ts`)**:
   - JWT strategy menyimpan `id`, `roleId`, `role` beserta `permissions` di token & session.
   - **A2 Hardening:** Auto-create akun via Google OAuth **dinonaktifkan** (hanya user yang sudah dibuat admin yang bisa login Google). Signup credentials mendapat role default `pendaftar` (0 permission operasional) sampai admin menaikkan perannya.
   - Event `signIn`, `signOut`, dan login gagal otomatis dicatat ke `audit_log`.
3. **API Authorization & Branch Scoping**:
   - Semua API route bisnis wajib memverifikasi session + permission di server (`guardPermissions` / `requirePermission` / `requireAnyPermission` / `getDakemActorContext`).
   - Akses database menggunakan `supabaseAdmin` (read) atau `getActorClient({ request })` (write, menyuntikkan header `x-app-user-id`, `x-app-user-name`, `x-app-user-role`, `x-app-ip`, `x-app-reason` agar trigger `audit_log_row()` merekam aktor).
   - Non-admin di-scope berdasarkan cabang dari record `anggota` miliknya (`anggota.user_id = user.id`).
4. **File / Dokumen Storage (Private Buckets)**:
   - Bucket `anggota` dan `dana-kematian` bersifat **PRIVATE** (migration 044).
   - Upload melalui `POST /api/upload` (service-role, max 5MB, PDF/JPEG/PNG).
   - Preview/download wajib melalui `GET /api/files?bucket=<bucket>&path=<path>` (helper client `lib/utils/signed-file-url.ts`), yang memverifikasi session + permission bucket lalu mengembalikan redirect 302 ke signed URL berumur 300 detik.

### Pola Arsitektur Domain
- **Route Handler (`app/api/**/route.ts`)**: parsing query/body, cek RBAC, delegasi validasi & bisnis ke `lib/utils/*` & `lib/server/*`, pemanggilan DB via `getActorClient` / `supabaseAdmin`, trigger notifikasi (`lib/server/create-notification.ts`).
- **Service Layer (`lib/server/*-service.ts`)**: enkapsulasi payload normalization, cross-module business rules (mis. blokir hapus/pengakhiran jika ada klaim dakem aktif, approval create/edit/delete anggota untuk non-admin, RPC atomik penggantian rekening).
- **Workflow / State Machine (`lib/workflow/*`)**: single source of truth untuk daftar status, label badge, dan transisi valid:
  - **Dana Kematian:** `draft` → `proses_pusat` (Verifikasi Pusat) → `verified` (Valid) → `penyaluran` → `terima_ahli_waris` → `laporan` → `selesai` (cabang koreksi `pending_dokumen`/`revisi_pusat`, terminal `batal`/`ditolak`). Transisi `laporan → selesai` mewajibkan record di `anggota_kematian` (gate NEW-6 → `409 ENTRY_KEMATIAN_REQUIRED`).
  - **Workflow 2-tahap (Mutasi Cabang, Pengakhiran Keanggotaan, Perubahan Kepengurusan):** `menunggu` → `diverifikasi_pc` → `disetujui_pp` (atau `ditolak` / `dibatalkan`).
- **Frontend Layer**:
  - Client components + TanStack Query hooks di `lib/hooks/use-*-api.ts`.
  - Navigasi sidebar difilter oleh `filterMenuByPermissions` berdasarkan `config/menu.config.tsx`.
  - Proteksi halaman/komponen menggunakan `PageGuard` / `PermissionGuard` (`components/rbac/`).

---

## 3. Skema Database & Relasi Inti

Database tunggal PostgreSQL (Supabase) dengan **48+ tabel** yang terbagi menjadi 2 pengelola skema:

### A. Tabel Prisma (`prisma/schema.prisma`) — 9 Tabel
- `User` (1:N dari `UserRole`, 1:N ke `Account`, `Session`, `SystemLog`)
- `UserRole` ↔ `UserPermission` melalui `UserRolePermission` (M:N RBAC)
- `Account`, `Session`, `VerificationToken` (NextAuth adapter)
- `SystemLog` (log lama user-management; di-bridge oleh `services/system-log.ts` ke `audit_log`)
- `SystemSetting` (konfigurasi umum, sosial, notifikasi)

### B. Tabel Domain Supabase (`supabase/migrations/`)

#### 1. Inti Keanggotaan & Lifecycle
| Tabel | Peran & Relasi Inti |
|---|---|
| `anggota` | **Data induk utama (~34K+ rows, ~70+ kolom)** — NIK, status (`kategori_anggota`, `status_anggota`, `status_mps`, `status_iuran`, `status_keanggotaan`), cabang (`kode_cabang` FK → `master_cabang.kode_cabang`), rekening bank, alamat, BPJS, soft-delete (`deleted_at`). `user_id` menyimpan Prisma `User.id` tanpa FK DB (migration 042). |
| `anggota_perubahan` | Antrean approval create/update/delete/rekening anggota oleh cabang (FK `anggota_id` → `anggota`, nullable untuk create). |
| `anggota_mutasi` | Riwayat append-only perpindahan cabang anggota (FK `anggota_id` → `anggota`). |
| `pengajuan_mutasi_cabang` | Pengajuan & workflow mutasi cabang 2 tahap (PC → PP), snapshot cabang asal/tujuan (FK `anggota_id` → `anggota`). |
| `anggota_kematian` | Single source of truth fakta meninggal dunia per anggota (1:1 `UNIQUE(anggota_id)` → `anggota`). Menjadi prasyarat gate NEW-6 pada Dana Kematian. |
| `pengakhiran_keanggotaan` | Workflow pengakhiran keanggotaan / berhenti (FK `anggota_id` → `anggota`). |
| `anggota_kepengurusan` | Workflow & riwayat jabatan pengurus (`angkat`, `pindah`, `berhentikan`, alasan pemberhentian; FK `anggota_id` → `anggota`). |
| `anggota_rekening` | Histori append-only penggantian rekening bank (FK `anggota_id` → `anggota`, `kode_bank` → `master_bank`). Diubah atomik lewat RPC `apply_penggantian_rekening()`. |
| `nik_master` & `nik_kepemilikan` | Pewarisan NIK antar anggota/ahli waris (`nik_kepemilikan.nik_id` → `nik_master`, `anggota_id`/`source_anggota_id`/`heir_anggota_id` → `anggota`). |

#### 2. Pelayanan & Dana Kematian
| Tabel | Peran & Relasi Inti |
|---|---|
| `dana_kematian` | Pengajuan & proses klaim Dana Kematian (±100 kolom: data almarhum & ahli waris, 14+ kolom `file_*`, 10 flag `dokumen_*_verified`, timeline `waktu_0..7` + tanggal bisnis, claim/assignment `cabang_pemilik_kode` → `master_cabang`, `tarif_id` → `master_tarif_dana_kematian`, `anggota_id` → `anggota`). |
| `riwayat_proses_dakem` | Domain history perubahan status dakem (diisi trigger `trg_log_status_change`, dibaca API timeline). |
| `dana_kematian_config` & `dana_kematian_config_history` | Konfigurasi dinamis batas masa klaim (default 4 tahun) & override dokumen wajib/opsional. |
| `laporan_periode_dakem` | Rekap laporan periode dakem per cabang (catatan: tabel ada di DB tetapi belum punya file migration awal — terdokumentasi sebagai schema drift). |
| `dana_sosial` | Pengajuan & penyaluran bantuan sosial (FK `anggota_id` → `anggota`, `kategori_bantuan_id` → `master_kategori_bantuan`). |

#### 3. Keuangan
| Tabel | Peran & Relasi Inti |
|---|---|
| `pembayaran_sumbangan` | Pencatatan & verifikasi pembayaran iuran/sumbangan (FK `anggota_id` → `anggota`). |
| `arus_kas` | Pencatatan arus kas masuk/keluar (FK opsional ke `anggota`, `dana_kematian`, `dana_sosial`, `pembayaran_sumbangan`). |
| `laporan_periode` | Laporan keuangan periodik (harian/bulanan/tahunan). |

#### 4. Master Data & Wilayah
- `master_regional` (1:N) → `master_witel` (1:N) → `master_cabang`
- `master_bank`, `master_kategori_bantuan`, `master_tarif_dana_kematian`
- `provinces` → `regencies` → `districts` → `villages` (satu-satunya kelompok tabel dengan policy public SELECT untuk data referensi wilayah)

#### 5. Audit, Notifikasi, Chat & Operasional
- `audit_log` + `audit_table_config`: Audit trail terpusat trigger-based (`audit_log_row()` terpasang di ~25 tabel domain). Otomatis mencatat `old_values`, `new_values`, `changed_fields`, masking kolom sensitif (`norek_bank`), serta membaca aktor dari header PostgREST (`request.headers`).
- `batch_operation_log`: Log operasi massal (import Excel, bulk delete) — `performed_by` bertipe `VARCHAR(255)` (kompatibel Prisma `User.id`).
- `notifications` + `notification_routing`: Notifikasi in-app berbasis routing dinamis per `event_type` ke `target_role_slugs`.
- `chat_messages`: Pesan chat internal pengguna.

### C. Keamanan DB & Catatan Skema Penting
- **Zero-Trust RLS (Migration 039):** RLS aktif di seluruh tabel; tidak ada policy untuk `anon`/`authenticated` (kecuali 4 tabel wilayah SELECT). Semua query aplikasi wajib melalui API route server (service-role / Prisma). **Jangan pernah query tabel bisnis langsung dari client component dengan `supabase` anon key.**
- **Tabel Legacy / Dead (Jangan Dipakai untuk Fitur Baru):** `anggota_history` (trigger dihentikan di migration 038, digantikan `audit_log`), `audit_dana_kematian` (masih ditulis trigger lama tapi tidak dibaca UI), `dokumen_kematian`, `perhitungan_dana_kematian`, `anggota_backup_002`, serta 16 SQL views yang 0 referensi kode.
- **Kolom Pitfall pada `dana_kematian`:** Jangan menulis ke `dana_kematian.kode_cabang` (tidak ada di produksi karena migration 019 tidak diterapkan) — gunakan `cabang_pemilik_kode` (migration 027).

---

## 4. Konvensi Koding

### Gaya Penamaan & Formatting
- **File & Folder:** `kebab-case` untuk route, hooks (`use-*-api.ts`), server services (`*-service.ts`), utils, workflow; `PascalCase` untuk komponen domain React (`MemberFormModal.tsx`, `PPVerificationPanel.tsx`), dan `kebab-case` untuk komponen UI shadcn (`components/ui/*`).
- **Database & API Payload Domain:** `snake_case` mengikuti kolom PostgreSQL (`nama_anggota`, `status_proses`, `tanggal_meninggal`, `kode_cabang`).
- **Model Prisma / Auth:** `camelCase` (`roleId`, `createdAt`, `isTrashed`, `lastSignInAt`).
- **Bahasa:** Kode/identifier campuran Inggris-Indonesia sesuai domain P2TEL; pesan error, label UI, dan komentar dokumentasi dominan **Bahasa Indonesia**.
- **Import Order (Prettier):** Node builtins → `react` → `next` → third-party → `@/types` → `@/config` → `@/lib` → `@/hooks` → `@/providers` → `@/services` → `@/components/ui` → `@/components` → `@/app` → relative → styles.

### Pola API Route
- **Auth & Permission Guard:**
  - Pola modern: `guardPermissions([...])` / `guardSession()` dari `lib/api-guard.ts`, atau `requirePermission` / `requireAnyPermission` dari `lib/rbac-server.ts` (di dalam `try/catch` yang memetakan `UNAUTHORIZED` → `401` dan `FORBIDDEN` → `403`).
  - Khusus Dana Kematian: `getDakemActorContext()` & `getActorCabang()` dari `lib/server/dakem-enforcement.ts`.
  - **Penting:** Untuk operasi write/mutasi, selalu gunakan `await getActorClient({ request })` agar `audit_log` merekam aktor & IP. Untuk operasi read, gunakan `supabaseAdmin` (setelah permission check).
- **Validasi Request:**
  - Modul `user-management` & `(auth)`: menggunakan **Zod** (`*Schema.safeParse()`).
  - Modul domain (`pengakhiran`, `kepengurusan`, `mutasi-cabang`, `dana-kematian`, `anggota`): menggunakan fungsi validator pure di `lib/utils/*-validation.ts` yang mengembalikan array error terstruktur (`{ field, message }`) → response `400` dengan `{ error, fields, code: 'VALIDATION_ERROR' }`.
- **Format Response API:**
  - **List / Paginated:**
    ```json
    {
      "data": [...],
      "pagination": { "total": 100, "page": 1, "limit": 10, "totalPages": 10 }
    }
    ```
  - **Single / Mutasi:** `{ "data": {...}, "message": "..." }` (HTTP `200` atau `201`).
  - **Error:** `{ "error": "Pesan dalam Bahasa Indonesia", "code": "UNAUTHORIZED | PERMISSION_DENIED | VALIDATION_ERROR | ...", "details"?: "..." }` (pada modul Prisma lama `/api/user-management/*`, kadang menggunakan key `message` alih-alih `error`).
- **Soft Delete & Optimasi Query:**
  - Filter selalu menyertakan `.is('deleted_at', null)` pada tabel ber-soft-delete.
  - List `GET /api/anggota` default memilih 15 kolom ringkas; gunakan `?fields=full` hanya saat butuh seluruh 70+ kolom (mis. export Excel).
  - Dashboard overview memakai agregasi SQL + header `Cache-Control` untuk menghindari full-table scan 34K baris di JS.

### Pola RBAC Dual-Slug (Perlu Diperhatikan)
- Ada dua konvensi slug permission Dana Kematian yang koeksisten (`dana_kematian.manage_pc` / `dana_kematian.verify_pp` dot-notation vs `dana_kematian_pc_*` underscore di `lib/permissions/dana-kematian.ts`). Role utama di DB meliputi `administrator`, `ketua-1`, `ketua-2`, `pc_staff`, `pc_kepala`, `pp_staff`, `pp_kepala`, `keuangan`, `user`, `pendaftar`.
- `administrator` selalu lolos semua pengecekan permission di `lib/rbac.ts`.

### Pola Testing
- Logic bisnis pure (validator, state machine transitions, date-order, tariff-sync, audit masking, claim rules) dipisahkan dari HTTP/DB agar mudah dites dengan `node:test` + `node:assert` melalui `npm test` (`tsx --test`). Pertahankan pemisahan ini saat menambah fitur baru.

---

## 5. Konteks Bisnis, Dokumentasi Eksisting & Riwayat Isu Terakhir

### Konteks Bisnis SIPATEL (P2TEL)
SIPATEL mengelola data ±34.000+ anggota pensiunan Telkom di berbagai Pengurus Cabang (PC) di bawah koordinasi Pengurus Pusat (PP):
- **Menu Aktif di Sidebar:** `Dashboard`, `Keanggotaan` (Pendaftaran, Pengelolaan Data, Perubahan Data Pribadi, Penggantian Rekening, Perubahan Kepengurusan, Pemberhentian Pengurus, Mutasi Cabang, Data Meninggal Dunia, Pengakhiran Keanggotaan), `Pelayanan` (Dana Kematian), `Manajemen Pengguna` (Pengguna, Role, Hak Akses, Riwayat Aktivitas / Audit Trail).
- **Menu Disembunyikan Sementara (Route & API Tetap Ada):** `Dana Sosial`, `Keuangan`, `Surat Elektronik`, `History Anggota` (lama), `Manajemen Notifikasi`, `Settings`.
- **Kontrol Integritas Data:** Perubahan data sensitif anggota dipisahkan ke menu khusus masing-masing (rekening, kepengurusan, mutasi cabang, kematian, pengakhiran). Non-admin/cabang yang mengubah/membuat/menghapus anggota melewati antrean approval (`anggota_perubahan`) yang diputuskan admin.

### Peta Dokumentasi Utama di Repository
- **Root Audit & Deployment Reports:**
  - `SIPATEL_TECHNICAL_OPTIMIZATION_AUDIT.md` — audit inventaris DB, redundansi, performa, dan dead code.
  - `SIPATEL_ARCHITECTURAL_AUDIT.md` — audit arsitektur menyeluruh.
  - `SIPATEL_PHASE1_SECURITY_HARDENING_PLAN.md`, `SIPATEL_PHASE1_FINAL_REVIEW.md`, `SIPATEL_STAGING_VALIDATION_REPORT.md`, `SIPATEL_STAGING_SETUP_GUIDE.md` — rencana & bukti validasi security hardening (S1–S5, A2, NEW-6, RLS 039, role `pendaftar` 041, backfill 040).
  - `IMPORT_GUIDE.md`, `NIK_INHERITANCE_GUIDE.md`, `README_BACKEND_SETUP.md`, `ANGGOTA_AUDIT_SUMMARY.md`, `CONVERSATION_SUMMARY.md`.
- **Folder `docs/`:**
  - `PROPOSAL_KEPUTUSAN_BISNIS_SIPATEL.md` — daftar fitur terimplementasi & keputusan bisnis yang masih terbuka (resubmit ditolak, kriteria klaim cabang, deadline koreksi 30 hari, eskalasi nominal Ketua II, dll.).
  - `RBAC-GUIDE.md`, `RBAC-SETUP.md`, `PAGE-API-PROTECTION-GUIDE.md`.
  - `business-process-dana-kematian-complete.md`, `dana-kematian-workflow.md`, `panduan-verifikasi-pc-ke-pp.md`.
  - Audit spesifik fitur: `audit-trail-history-audit.md`, `entry-meninggal-dunia-audit.md`, `pengakhiran-keanggotaan-audit.md`, `perubahan-data-pribadi-audit.md`, `perubahan-kepengurusan-audit.md`, `pemberhentian-pengurus-audit.md`, `penggantian-rekening-audit.md`.

### Riwayat Perubahan & Isu Terakhir (Git History + Security Audit Batch 1–3)
1. **Fase 1 & 2 Security Hardening (Sudah Diterapkan):**
   - Migrasi 25+ API route dari anon client ke service-role (`supabaseAdmin`/`getActorClient`).
   - Hardening `POST /api/setup-rbac`, penonaktifan auto-create Google OAuth (A2), role default `pendaftar` (041), Zero-Trust RLS seluruh tabel (039), `batch_operation_log` (039b), backfill & gate NEW-6 entry kematian (040), perbaikan FK `anggota.user_id` (042), perbaikan typo `dibuat_olez` (043), dan bucket storage private + endpoint `/api/files` signed URL (044).
   - Pembersihan 84 halaman demo Metronic yang tidak terpakai.
2. **Optimasi Performa & Bugfix Terbaru:**
   - Dashboard overview dioptimalkan ke agregasi SQL + `Cache-Control` (dari 34K rows ke <100 rows) + perbaikan bug destructuring `Promise.all`.
   - `GET /api/anggota` default select 15 kolom ringkas (`fields=full` untuk detail/export Excel).
   - **Maintenance Mode** (`middleware.ts` + `/maintenance` full-viewport split-screen dengan bypass cookie untuk pemilik sistem).
3. **Security & Stability Audit Remediation (Batch 1–3 — Selesai):**
   - **Batch 1 (C1–C4):** RBAC `guardPermissions` penuh di seluruh `/api/user-management/*` & `/api/notification-routing` (termasuk anti-self-role-change & anti-delete last admin via `user-management-guard.ts`), penghapusan kebocoran hash `password` via `SAFE_USER_SELECT`, RBAC per bucket + kepemilikan cabang + lock status di `/api/upload` (`upload-guard.ts`), serta allowlist payload + lock status awal (`draft` | `proses_pusat`) di `POST /api/dana-kematian` (`dakem-create-payload.ts`).
   - **Batch 2 (H1–H6):** Scoping cabang anti-IDOR terpusat (`assertAnggotaCabangScope` di `anggota-scope.ts`/`anggota-service.ts`) pada seluruh `anggota/[id]/**` & `approvals`; pemisahan role PC vs PP + optimistic lock pada `mutasi-cabang`, `pengakhiran-keanggotaan`, & `anggota-kepengurusan` + side-effect apply cabang & `anggota_mutasi` saat `mutasi-cabang` disetujui PP; migrasi 6 `GET` keuangan & `anggota-rekening-service` keluar dari anon `supabase`; auth/RBAC gate pada `laporan-periode-dakem`, `notifications`, & `chat`; migrasi 7 tautan UI ke `signedFileUrl()`; migration `20261215_045_allow_nullable_dakem_draft_fields.sql` (`F-STG-2`), bugfix `reassign` claim Pusat, & hardening `POST /api/dana-kematian/import`.
   - **Batch 3 (M1–M5, L1–L3):** `getActorClient` pada `laporan-periode-dakem/[id]` & `dakem-config`; auth-first + optimistic lock di `PUT /api/dana-kematian/[id]`; refactor `PageGuard` & `PermissionGuard` (0 error `react-hooks/rules-of-hooks`); explicit allowlist `mapDocumentVerifications` di `verify/route.ts`; scoping baca klaim PC + masking PII ahli waris (`dakem-visibility.ts`) & validasi kepemilikan cabang di `/api/files`; pembersihan `claim.kode_cabang`, `auditModule`, dan unused import `supabase`.

### Hal yang Perlu Diwaspadai Sebelum Mengubah Kode
1. **Jangan gunakan `lib/supabase.ts` (anon client) di API atau `lib/server/`** — RLS Zero-Trust memblokir query anon; gunakan `supabaseAdmin` (read) atau `getActorClient({ request })` (write) di API route.
2. **Jangan tampilkan raw public URL Supabase Storage** — bucket bersifat private; selalu bungkus URL dokumen dengan helper `signedFileUrl()` (`/api/files?bucket=...&path=...`).
3. **Jangan tulis ke `dana_kematian.kode_cabang`** (kolom tidak ada di produksi); gunakan `cabang_pemilik_kode` & `cabang_asal_melapor`.
4. **Migration `20261215_045_allow_nullable_dakem_draft_fields.sql` (`F-STG-2`):** Pastikan migration ini sudah dieksekusi di staging/produksi agar simpan draft parsial Dana Kematian berjalan tanpa error `NOT NULL` (validasi 4 kolom wajib tetap ditegakkan saat submit ke `proses_pusat`).
5. **Penomoran Migration SQL:** Terdapat nomor duplikat historis di `supabase/migrations/`. Untuk migration baru, gunakan prefix tanggal `YYYYMMDD_NNN_deskripsi.sql` yang idempotent (`IF NOT EXISTS` / `DO $$`) beserta komentar rollback.
6. **Selalu tegakkan otorisasi & scoping di server:** `PageGuard` / `PermissionGuard` sudah bebas pelanggaran React Hooks dan mendukung array `permissions` + `type="all" | "any"`, namun proteksi keamanan sesungguhnya tetap wajib di API route server (`guardPermissions`, `assertAnggotaCabangScope`, `evaluateTwoStageWorkflowActor`).
