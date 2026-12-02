# FASE 1 — RANCANGAN Security Hardening (Menunggu Persetujuan — BELUM DIEKSEKUSI)

> Dokumen ini adalah rancangan teknis sesuai instruksi: *"Sebelum mengaktifkan RLS dan
> mengubah policy production, tampilkan terlebih dahulu rancangan policy per tabel,
> strategi migrasi 25 API route, serta mekanisme authorization yang akan digunakan."*
> **Tidak ada RLS/policy/GRANT produksi yang diubah pada tahap ini.**

---

## A. Temuan Review NextAuth & Authorization (kode — tanpa perubahan)

| # | Temuan | Status |
|---|---|---|
| A1 | NextAuth: JWT 24 jam, Credentials (bcrypt) + Google. Role+permissions di-embed di token via `jwt()` callback dan diverifikasi ulang dari DB oleh `getCurrentUser()` di server (`requirePermission*`). | ✅ Pola sehat |
| A2 | `allowDangerousEmailAccountLinking: true` pada GoogleProvider + profil Google yang tidak terdaftar **otomatis membuat User ACTIVE dengan role default** → siapa pun dengan akun Google dapat mendaftar sendiri. | 🔴 Flag — **keputusan bisnis** (mengubah auth = di luar mandat; dicatat untuk dibahas) |
| A3 | `middleware.ts` hanya mengecek keberadaan token; enforcement permission terjadi di tiap API route (`requirePermission*`) + menu config. Halaman bisnis di-render client-side dan bergantung pada 403 API. | 🟡 Acceptable; catat: jangan pernah menarik data lewat client langsung (lihat C) |
| A4 | Scope data per cabang untuk non-admin memakai `anggota.nama_cabang` (string) — bukan kode FK. Konsisten di seluruh modul. | 🟡 Catatan desain (dipertahankan; master_cabang belum berisi data) |
| A5 | **25 API route memakai anon client** (`lib/supabase.ts`) untuk baca/tulis tabel bisnis — satu-satunya alasan anon key (publik) "terpakai" server-side, dan sumber celah ketika RLS tidak aktif. | 🔴 Inti masalah — migrasi (bagian C) |
| A6 | `lib/supabase.ts` membuat client saat import & `throw` bila env anon tidak ada → modul ini ter-import oleh komponen client (hanya untuk type) → anon key ter-bundle ke browser. | 🔴 Dibereskan di Stage 1 (bagian C) |

**Mekanisme authorization TARGET (tidak berubah dari desain aplikasi):**
1. Autentikasi: NextAuth JWT (server-only verification).
2. Otorisasi aplikasi: RBAC permission-slug per route (`requirePermission`/`requireAnyPermission`/actor-context Dakem) + scope cabang + ownership claim Dakem (`canEditClaim`/`canClaimClaim`) — **semua tetap apa adanya**.
3. Otorisasi database: **zero-trust RLS** — seluruh akses data dari Next.js API lewat **service-role** (`getActorClient()` bermuatan header aktor untuk audit trail; `postgres` via Prisma untuk modul User). `anon`/`authenticated` tidak mendapat policy apa pun → deny-by-default. *(Terverifikasi: `postgres` & `service_role` = `bypassrls` → Prisma/NextAuth tidak terganggu.)*
4. Key management: `SUPABASE_SERVICE_ROLE_KEY` tetap server-only (tidak pernah `NEXT_PUBLIC_*`). Anon key tidak lagi dibutuhkan aplikasi setelah migrasi route & pembersihan bundle.

## B. Rancangan Policy Per Tabel (48 tabel — matriks lengkap)

**Prinsip:** RLS ON = deny-by-default untuk anon/authenticated; policy hanya dibuat bila ada kebutuhan akses non-service-role yang eksplisit. Kolom `authenticated` pada matriks = policy khusus Supabase-Auth (aplikasi ini TIDAK memakai Supabase Auth — `auth.users` = 1 akun tak terpakai) → **tidak ada policy authenticated di target**.

### B.1 Tabel Prisma/NextAuth & internal (9) — RLS ON, TANPA policy
`"User"`, `"UserRole"`, `"UserPermission"`, `"UserRolePermission"`, `"Account"`, `"Session"`, `"VerificationToken"`, `"SystemLog"`, `"SystemSetting"`
→ Akses eksklusif via Prisma (postgres) & service role (API user-management). **Menutup kebocoran email + hash password + seluruh RBAC via anon.**

### B.2 Tabel bisnis inti (30) — RLS ON, TANPA policy
`anggota`, `anggota_history`, `anggota_kematian`, `anggota_kepengurusan`, `anggota_mutasi`, `anggota_perubahan`, `anggota_rekening`, `pengajuan_mutasi_cabang`, `pengakhiran_keanggotaan`,
`dana_kematian`, `dana_kematian_config`, `dana_kematian_config_history`, `riwayat_proses_dakem`, `audit_dana_kematian`, `dokumen_kematian`, `perhitungan_dana_kematian`, `dana_kematian_status_log` *(untracked)*,
`dana_sosial`, `pembayaran_sumbangan`, `arus_kas`, `laporan_periode`, `laporan_periode_dakem`,
`nik_master`, `nik_kepemilikan`, `master_cabang`, `batch_operation_log` *(setelah 025)*,
`notifications`, `notification_routing`, `chat_messages`, `audit_log`, `audit_table_config`
→ Semua akses lewat API (service role). Termasuk **DROP 3 policy permissive** `"service role full access"` (roles=public) di `notifications`/`chat_messages`/`notification_routing` — service role mem-bypass RLS sehingga policy itu tidak berguna selain membuka akses anon.


### B.3 Tabel master (6) — RLS ON, TANPA policy (hapus policy lama)
`master_bank`, `master_regional`, `master_witel`, `master_kategori_bantuan`, `master_tarif_dana_kematian` *(RLS sudah ON)*, `master_cabang` *(RLS belum ON → diaktifkan)*

**DROP policy lama per tabel (masing-masing 3 policy):**
- `"Allow public read access on ..."` — **alasan drop**: `master_tarif_dana_kematian` membocorkan **besaran dana kematian** ke publik; master lain tidak dibutuhkan publik (API master-* sudah lewat server).
- `"Allow authenticated to view all ..."` — tidak ada user Supabase Auth; tidak berguna.
- `"Allow ... managers to modify ..."` (`TO authenticated FOR ALL USING(true)`) — no-op keamanan; menulis tetap via service role.

### B.4 Tabel wilayah (4) — RLS ON + SATU policy public read (dipertahankan)
`provinces`, `regencies`, `districts`, `villages`
- **KEEP** `"Allow public read access on ..."` (data referensi publik wilayah Indonesia; runtime app bahkan memakai API eksternal/static JSON — tabel hanya untuk seed).
- **DROP** `"Allow authenticated users to manage ..."` (`TO authenticated FOR ALL USING(true)`) — menutup mutasi wilayah oleh role non-service.
*(Alternatif: tanpa policy sama sekali — identik aman; dipertahankan untuk kompatibilitas tooling Supabase. Keputusan minor, default: KEEP read-only.)*

### B.5 Ringkasan perubahan object DB (migration `039_enable_rls_hardening.sql`)

| Aksi | Jumlah |
|---|---|
| `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` | 25 tabel (semua yang RLS-nya belum aktif: anggota, dana_kematian, dana_sosial, pembayaran_sumbangan, arus_kas, laporan_periode, laporan_periode_dakem, nik_master, nik_kepemilikan, master_cabang, riwayat_proses_dakem, audit_dana_kematian, dokumen_kematian, perhitungan_dana_kematian, dana_kematian_status_log, anggota_history, anggota_mutasi, anggota_perubahan, anggota_rekening, dana_kematian_config, dana_kematian_config_history, + 9 tabel Prisma) |
| `DROP POLICY` | 3 policy `"service role full access"` (notifications/chat/notification_routing) + 5×3 policy master_* + 2 policy `dana_kematian_status_log` (auth.uid-based, inert) + 4 policy `"Allow authenticated users to manage"` wilayah = **total 24 policy** |
| `CREATE POLICY` | 4 policy `"Allow public read access on ..."` wilayah — **retained** (sudah ada; hanya verifikasi keberadaan, idempotent) |
| GRANT/REVOKE | **Tidak diubah pada tahap ini** (RLS sudah memutus anon). Opsi defense-in-depth `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated` dicatat sebagai **tahap lanjutan terpisah** (berdampak ke tooling Supabase Studio/anon endpoints — perlu window maintenance sendiri) |

Sifat migration: **idempotent** (guard `IF NOT EXISTS`/`IF EXISTS`), **reversibel penuh** (`039_rollback.sql`: disable RLS per tabel + re-CREATE policy dari definisi tersimpan di Fase 0), **tidak menyentuh data**.

## C. Strategi Migrasi 25 API Route Anon → Service Client

**Urutan WAJIB: route dulu → RLS kemudian** (enable RLS sebelum route dimigrasi = aplikasi rusak).

Daftar lengkap 25 route (grep `import { supabase } from '@/lib/supabase'`):

| # | Route | Catatan |
|---|---|---|
| 1 | `app/api/anggota/route.ts` | GET list (baca) + POST create |
| 2 | `app/api/anggota/[id]/route.ts` | GET/PUT/DELETE |
| 3 | `app/api/anggota/[id]/documents/route.ts` | dokumen anggota |
| 4 | `app/api/anggota/[id]/history/route.ts` | sudah punya fallback `supabaseAdmin ?? supabase` — rapikan |
| 5 | `app/api/anggota/[id]/mutasi/route.ts` | riwayat mutasi |
| 6 | `app/api/anggota/[id]/penggantian-rekening/route.ts` | transaksional via RPC |
| 7 | `app/api/anggota/[id]/perubahan-data/route.ts` | usulan perubahan |
| 8 | `app/api/anggota/[id]/pewarisan/route.ts` | NIK |
| 9 | `app/api/anggota/[id]/recommendations/route.ts` | rekomendasi |
| 10 | `app/api/anggota/approvals/route.ts` | approval list |
| 11 | `app/api/anggota/approvals/[id]/route.ts` | approval keputusan (TULIS) |
| 12 | `app/api/anggota/batch-import/route.ts` | import massal (TULIS) |
| 13 | `app/api/anggota/bulk-delete/route.ts` | hapus massal (TULIS) |
| 14 | `app/api/anggota/me/route.ts` | profil sendiri |
| 15 | `app/api/auth/signup/route.ts` | **self-service signup — baca cek NIK + INSERT anggota** (wajib migrasi, jika tidak RLS memutus registrasi) |
| 16 | `app/api/dana-sosial/route.ts` | modul arsip — tetap dimigrasi (kode masih hidup) |
| 17 | `app/api/dana-sosial/[id]/route.ts` | idem |
| 18 | `app/api/keuangan/laba-rugi/route.ts` | idem |
| 19 | `app/api/keuangan/neraca/route.ts` | idem |
| 20 | `app/api/keuangan/ringkasan/route.ts` | idem |
| 21 | `app/api/master-cabang/route.ts` | master data |
| 22 | `app/api/master-cabang/[id]/route.ts` | master data |
| 23 | `app/api/nik-kepemilikan/route.ts` | pewarisan NIK |
| 24 | `app/api/nik-master/route.ts` | NIK master |
| 25 | `app/api/nik-master/[id]/route.ts` | NIK master |

**Pola migrasi seragam (mekanis):**
- Baca: `supabase` → `supabaseAdmin` (`lib/supabase-storage.ts`) — tanpa overhead sesi.
- Tulis: `supabase` → `await getActorClient({ request })` — service role + header aktor → **audit trail tetap mencatat pelaku** (trigger 036 membaca `request.headers`).
- Signup (route publik tanpa session): `getActorClient` otomatis tanpa header aktor (anonim) — aman; permission route signup tetap publik sebagaimana desainnya.
- Setelah 25 route selesai: **`lib/supabase.ts` dipecah** — client anon dihapus / dipindah server-only; interface type dipindah ke `lib/types/` (menghilangkan anon key dari bundle browser, dan module tidak lagi `throw` tanpa env).

**Sudah aman sejak awal (tidak perlu migrasi):** route Dakem & modul baru (kepengurusan/pengakhiran/mutasi/kematian/audit/notifikasi) sudah memakai `getActorClient`/`supabaseAdmin`. Frontend tidak pernah query DB langsung (import type saja — terverifikasi).


## D. Storage: Private Bucket + Signed URL (NEW-8 — disetujui, rancangan teknis)

**Arsitektur target:**
```
Browser ── GET /api/files?bucket=&path= ──> Next.js API
   1. NextAuth session (wajib)
   2. Permission module (mis. dakem: canManagePC/canVerifyPP; anggota: VIEW_KEANGGOTAAN)
   3. Ownership per record (cabang non-pusat: cabang_pemilik_kode / nama_cabang scope —
      memakai ulang lib/server/dakem-claim-rules + pola scope anggota)
   4. supabaseAdmin.storage.createSignedUrl(path, 300s) → redirect/JSON URL singkat
```

**Prinsip implementasi:**
1. Endpoint baru `GET /api/files?bucket=<anggota|dana-kematian>&path=<folder/file>` — tidak mengubah data; URL lama di kolom `file_*` tetap disimpan sebagai *path sumber* (parser path dari URL sudah ada: pola `deleteFromSupabaseStorage`).
2. Frontend: komponen tampilan dokumen (DanaKematianDetailModal, DocumentGrid, DetailModal anggota, dst.) mengganti `<src={publicUrl}>` dengan fetch signed URL on-demand (atau `<src="/api/files?...">` via endpoint streaming — dipilih pada implementasi, keduanya menjaga authorization server-side).
3. Upload tetap via API server (`/api/upload` → service role) — sudah aman.
4. **Urutan rilis**: (a) deploy endpoint + update komponen (bucket masih public — tidak ada breakage), validasi; (b) **barulah** jalankan migration `2026xxxx_storage_private.sql`: `UPDATE storage.buckets SET public = false WHERE id IN ('anggota','dana-kematian');` — file existing TIDAK dipindah/dihapus; rollback = `SET public = true` (instan).
5. Storage policies existing (`storage.objects` utk bucket dana-kematian: authenticated SELECT/INSERT/DELETE) dibiarkan — service role bypass; dapat dirapikan di fase berikutnya.

## E. Review Migration 025 (batch_operation_log) — keamanan untuk kondisi produksi saat ini

| Aspek | Analisis | Aman? |
|---|---|---|
| Duplikasi object | `batch_operation_log`, `batch_operation_type_enum`, function `update_batch_operation_status`/`log_batch_operation`/`cleanup_old_batch_logs`, 3 view — **semua belum ada di produksi** (terverifikasi Fase 0) + `IF NOT EXISTS` guard | ✅ |
| Data existing | Migration hanya CREATE + seed kosong — tidak ada INSERT/UPDATE/DELETE data | ✅ |
| **FK `performed_by → auth.users`** | ⚠️ **Masalah**: 036 sudah berjalan SEBELUM 025 → blok "drop FK" di 036 tidak akan berjalan ulang. API menyimpan **Prisma User.id** (bukan auth.users id) → INSERT akan gagal FK. *Mitigasi di audit-service sudah ada (fallback null + metadata)*, tetapi lebih bersih: **terapkan 025 versi revisi (039b) tanpa FK** | ✅ dengan revisi |
| RLS + policy | 2 policy SELECT (`request.user.id` GUC — tidak pernah di-set aplikasi → inert; EXISTS UserRole admin — role-level check DB). Service role bypass. Harmless; bisa dilewati di versi revisi | ✅ |
| View `batch_operation_*` | Join `auth.users` — read-only, aman | ✅ |
| Rollback | `DROP TABLE batch_operation_log; DROP FUNCTION ...; DROP VIEW ...;` (tabel kosong) | ✅ |

**Rencana**: migration baru `039b_create_batch_operation_log.sql` = isi 025 **tanpa** FK `performed_by` & tanpa policy (sesuai fix 036) → memulihkan `logBatchOperation()` yang saat ini gagal senyap. Dependency `audit-service.ts` tidak berubah.

## F. Roadmap Eksekusi Bertahap (setiap tahap independen: test + rollback sendiri)

| Stage | Isi | Mengubah DB? | Rollback | Gerbang validasi |
|---|---|---|---|---|
| **S0 (SELESAI)** | Hotfix NEW-1 kode_cabang (5 file) | ❌ | git revert | ✅ tsc 0 error, 172/172 PASS |
| S1 | Migrasi 25 route anon → service client (per batch modul: anggota → signup → master/NIK → keuangan/dana-sosial) | ❌ | git revert per batch | 172 test + smoke API per route + audit_log masih mencatat aktor pada route tulis |
| S2 | Pecah `lib/supabase.ts` → `lib/types/*` + client server-only; hilangkan anon key dari bundle | ❌ | git revert | build + grep bundle bebas anon key |
| **S3** | **Migration 039 (RLS hardening)** — HANYA setelah S1+S2 tervalidasi di environment staging | ✅ (metadata + policy, bukan data) | `039_rollback.sql` | probe anon: seluruh tabel DENY (script `verify-security-postfix.ts`); alur bisnis full (login, anggota CRUD admin/non-admin, dakem PC→PP→selesai, mutasi/pengakhiran/kepengurusan/rekening, audit-trail, notifikasi) |
| S4 | Endpoint `/api/files` + komponen signed URL | ❌ | git revert | preview/download dokumen utk 3 peran + negative test (user cabang ≠ pemilik) |
| **S5** | **Migration bucket private** (SET public=false) — setelah S4 tervalidasi | ✅ (flag bucket) | `SET public=true` instan | dokumen tetap tampil; akses URL publik lama → 400/404 |
| S6 | Migration 039b (batch_operation_log revisi) | ✅ (tabel baru) | DROP script | `logBatchOperation` insert berhasil (dicek via staging) |
| S7 (opsional, terpisah) | Defense-in-depth REVOKE anon grants + `setup-rbac` permission patch (patch kode bisa masuk S1) | ✅ | GRANT ulang | — |

**Patch kecil yang menyertai S1 (kode, bukan DB):** `/api/setup-rbac` + `requirePermission(PERMISSIONS.MANAGE_PERMISSIONS)` (SEC-1) — tidak mengubah mapping role/permission, hanya menutup eksekusi oleh non-admin.

## G. Security Regression Test (akan dibuat sebelum S3)

`scripts/verify-security-postfix.ts` (read-only probe):
1. Probe anon REST pada seluruh 48 tabel → assert HTTP ≠ 200 (401/403/404).
2. Probe anon `select=password` pada `"User"` → assert denied.
3. Cek `pg_policies`: tidak ada lagi policy `roles = {public}` selain 4 wilayah read.
4. Cek `relrowsecurity` seluruh tabel = true.
5. Probe signed URL tanpa session → 401.
Dijalankan manual pasca-S3/S5 (membutuhkan env + DB — tidak masuk `npm test` offline).

## H. Yang TIDAK Diubah (patuh instruksi)
Business flow, approval flow, status workflow, role & permission mapping, NextAuth config (A2 hanya dilaporkan), audit history & seluruh trigger audit (036/037), data existing, konfigurasi produksi Supabase di luar migration terkontrol di atas.


