# FASE 1 — Laporan Batch Implementasi (S0–S2 + Investigasi)

> Setiap batch dikerjakan & divalidasi terpisah sesuai instruksi. **Tidak ada
> migration/RLS/policy/trigger/konfigurasi auth yang diubah** pada sesi ini
> (perubahan database ditunda menunggu persetujuan rancangan S3–S6).

---

## BATCH S0 — Hotfix NEW-1: `kode_cabang` Dana Kematian (SESI SEBELUMNYA)

**File berubah (5):**
- `app/api/dana-kematian/route.ts` — INSERT tidak lagi menulis `kode_cabang` (kolom tidak ada di DB, 42703); field di-strip dari payload; kode cabang pengaju di-resolve **server-side** dari anggota aktor (menutup spoofing kepemilikan via request body) → tersimpan di `cabang_pemilik_kode` (FK valid).
- `app/api/dana-kematian/[id]/route.ts`, `[id]/claim/route.ts`, `[id]/documents/route.ts` — `kode_cabang` dihapus dari semua PostgREST select-list (juga fatal 42703); `actor_cabang` riwayat memakai `cabang_pemilik_kode`.
- `lib/supabase.ts` — field `kode_cabang` dihapus dari `CreateDanaKematianInput`.
**Migration:** tidak ada (Opsi A — kode only). **Testing:** TSC 0 error, 172/172 PASS.
**Rollback:** `git revert` commit ini.

## BATCH S1 — Migrasi 25 Route Anon Client → Service Client (4 sub-batch)

**Dokumentasi pra-migrasi (semua 25 route):** authentication & permission diverifikasi terjadi **SEBELUM akses data** di setiap route (tidak ada privilege escalation akibat migrasi — pola akses data tidak berubah, hanya client DB yang naik kelas ke service-role *setelah* authorization lolos). Pemisahan tanggung jawab klien:
- `supabaseAdmin` → **hanya baca** (read) setelah `requirePermission*`/`guardPermissions`.
- `getActorClient()` → **tulis** (service-role + header aktor `x-app-user-*` → audit trail tetap mencatat pelaku; signup = route publik → tanpa header aktor, input tervalidasi reCAPTCHA+schema).

### S1-1 Modul Anggota (14 route) ✅ VALID
- **Baca → `supabaseAdmin`** (dengan guard 503): `anggota/route.ts` (GET), `anggota/[id]/route.ts` (GET), `[id]/documents`, `[id]/history` (fallback anon dihapus), `[id]/mutasi`, `[id]/penggantian-rekening` (GET), `[id]/pewarisan`, `[id]/recommendations`, `approvals/route.ts` (GET), `me/route.ts`.
- **Tulis sudah `getActorClient`** — import anon unused dihapus: `[id]/route.ts` (PUT/DELETE), `[id]/perubahan-data`, `[id]/penggantian-rekening` (POST), `approvals/[id]`, `batch-import`, `bulk-delete`.
- `approvals/route.ts` (POST) — ditambah `getActorClient` (sebelumnya anon untuk INSERT `anggota_perubahan`).

### S1-2 Signup (1 route) ✅ VALID
- `app/api/auth/signup/route.ts` → `getActorClient({ request: req })` (route publik; insert anggota = fungsi yang dimaksud; input tervalidasi reCAPTCHA + schema).

### S1-3 Master-cabang + NIK (5 route) ✅ VALID
- **Baca → `supabaseAdmin`**: `master-cabang/route.ts` (GET), `master-cabang/[id]/route.ts` (GET), `nik-master/route.ts` (GET), `nik-master/[id]/route.ts` (GET), `nik-kepemilikan/route.ts` (GET).
- `nik-master/[id]` **PUT & DELETE** (sebelumnya masih anon untuk TULIS) → `getActorClient`.

### S1-4 Keuangan + Dana-sosial (5 route) ✅ VALID
- `dana-sosial/route.ts` (GET), `dana-sosial/[id]/route.ts` (GET), `keuangan/laba-rugi`, `keuangan/neraca`, `keuangan/ringkasan` — semua read-only → `supabaseAdmin`.

**Testing per batch:** `npx tsc --noEmit` = **0 error**; `npm test` = **172/172 PASS** (setelah setiap batch).
**Penghentian verifikasi:** `grep "import { supabase } from '@/lib/supabase'" app/api` = **0 file tersisa**.
**Migration:** tidak ada (murni kode).
**Rollback:** `git revert` per batch (4 commit terpisah disarankan saat commit).

## BATCH S2 — `/api/setup-rbac` Permission Gate ✅ VALID

- `app/api/setup-rbac/route.ts`: ditambah `requirePermission(MANAGE_PERMISSIONS)` **sebelum** operasi RBAC + penanganan `UNAUTHORIZED`/`FORBIDDEN` di catch. Sebelumnya cukup "sudah login" — user biasa dapat memicu (re)assignment permission seluruh role.
- **Tidak mengubah mapping role/permission** — hanya menutup eksekusi endpoint.
- **Testing:** TSC 0 error, 172/172 PASS. **Rollback:** git revert.


## INVESTIGASI NEW-6 (Addendum) — Trigger Dipertahankan, Tanpa Perubahan

📄 `SIPATEL_PHASE1_NEWS6_TRIGGER_ANALYSIS.md` §7 (baru). Ringkasan bukti:
- 2 anggota 'meninggal' tanpa entry kematian → **statusnya di-set trigger W2 saat klaim selesai** (timestamp `anggota.updated_at` identik detik-dengan-detik momen `selesai`).
- **Bukti kematian ADA di level klaim** (tanggal meninggal + surat kematian + SK pensiun) — memenuhi syarat backfill, namun backfill **ditunda menunggu persetujuan**.
- **`selesai` = pengajuan yang disetujui** pada jalur normal (wajib melewati approval Pusat di `verified→penyaluran`); celah terdokumentasi: pintasan `penyaluran→selesai` & tidak ada cek entry kematian.
- Rekomendasi menunggu keputusan bisnis: R1 (formalkan trigger), R2 (gate entry kematian sebelum `selesai`), R3 (tutup pintasan), R4/R5 (backfill + sinkron `status_keanggotaan`).
- **Trigger, W1, dan data TIDAK diubah.**

## ANALISIS A2 — Google Auto-Signup (Terpisah, Tanpa Perubahan)

📄 `SIPATEL_PHASE1_A2_GOOGLE_AUTH_ANALYSIS.md`. Ringkasan:
- 🚨 **Temuan P0 baru:** role default `user` ("User Data") memiliki **`view_keanggotaan` + `manage_keanggotaan` + `access_keanggotaan`** → sign-up mandiri (Google ATAU credentials) langsung memberi **akses baca 34.076 data anggota** (NIK, alamat, no HP, rekening). 0 user OAuth terpakai saat ini (celah belum terekspos tetapi aktif).
- `allowDangerousEmailAccountLinking: true`, tanpa allowlist domain, `ACTIVE` langsung (email verification disabled).
- 5 opsi mitigasi (A: matikan auto-create Google — rekomendasi; B: INACTIVE + aktivasi admin; C: allowlist domain; D: kurangi permission role default — butuh persetujuan karena menyentuh mapping permission; E: status quo). **Tidak ada yang dieksekusi.**

## SECURITY VALIDATION — Status Setelah Sesi Ini

`scripts/verify-security-postfix.ts` (read-only, dibuat sesi ini; baseline terekam):
- **Diperbaiki oleh S1+S2:** tidak ada lagi route API yang memakai anon client (0/25 tersisa) — kini **seluruh** akses data dari Next.js API lewat service-role/actor client. `setup-rbac` tertutup untuk non-admin.
- **Belum berubah (SESUAI RENCANA — menunggu S3):** anon REST probe masih HTTP 200 pada 21/22 tabel (RLS belum diaktifkan). Ini **kondisi sengaja ditunda** sesuai persetujuan: RLS baru boleh aktif setelah migrasi route tervalidasi penuh di staging (sekarang sudah terpenuhi dari sisi kode; menunggu persetujuan eksekusi migration `039`).
- Security regression test terpasang sebagai gerbang otomatis pasca-S3 (exit code ≠0 selama masih ada akses anon).

## TESTING — Ringkasan Lintas Batch

| Batch | tsc | npm test | Verifikasi tambahan |
|---|---|---|---|
| S0 (sesi lalu) | 0 error | 172/172 | probe kolom `kode_cabang` → tak lagi direferensikan |
| S1-1 Anggota (14 route) | 0 | 172/172 | grep anon import = 0 file |
| S1-2 Signup | 0 | 172/172 | — |
| S1-3 Master/NIK (5 route) | 0 | 172/172 | PUT/DELETE nik-master kini actor client |
| S1-4 Keuangan/Dana-sosial (5 route) | 0 | 172/172 | — |
| S2 setup-rbac | 0 | 172/172 | penanganan UNAUTHORIZED/FORBIDDEN ditambah |

**Catatan jujur batas pengujian:** 172 test unit tidak menguji route handler (level API). Validasi tambahan yang direkomendasikan sebelum deploy (butuh server berjalan + akun uji): smoke test API per route terdampak (login → list/create/edit anggota admin & non-admin → mutasi/pengakhiran/kepengurusan/rekening → dakem PC→PP→selesai → audit-trail → notifikasi), dan negative test (akses tanpa session → 401; user cabang → 403 lintas-cabang). Script `verify-security-postfix.ts` dijalankan ulang pasca-S3.

## RISIKO YANG MASIH TERSISA (Urutan Prioritas)

1. 🔴 **Anon key masih bisa akses CRUD 48 tabel secara langsung** (RLS belum aktif — menunggu persetujuan S3; baseline & rollback siap).
2. 🔴 **A2: registrasi mandiri memberi akses data anggota** (role default `view/manage_keanggotaan`) — menunggu keputusan bisnis Opsi A–E.
3. 🔴 **Bucket storage masih public** (S4–S5 menunggu persetujuan rancangan).
4. 🟡 Skenario B NEW-6 (klaim selesai tanpa entry kematian) dapat terulang — menunggu keputusan R2.
5. 🟡 `logBatchOperation` masih gagal senyap (`batch_operation_log` belum dibuat — S6/039b).
6. 🟡 P2 kecil: route GET `[id]/documents` & `[id]/recommendations` menempatkan `requirePermission` di luar try → error auth berpotensi 500 (perilaku lama, tidak diubah sesi ini karena menyangkut pola error-handling lintas route — masuk daftar refactor Fase 3).

## CARA ROLLBACK (per batch, independen)

| Batch | Rollback |
|---|---|
| S0 hotfix | `git revert <commit-S0>` |
| S1-1..S1-4 | `git revert <commit-per-batch>` (disarankan commit terpisah per sub-batch) |
| S2 | `git revert <commit-S2>` |
| Semua batch tidak menyentuh DB/data/migration/auth-config — revert kode = kembali ke kondisi awal penuh. |

## MIGRATION YANG DIJALANKAN

**Tidak ada.** Seluruh pekerjaan sesi ini murni kode + verifikasi read-only. Migration `039` (RLS), `039b` (batch_operation_log), dan bucket private menunggu persetujuan rancangan (`SIPATEL_PHASE1_SECURITY_HARDENING_PLAN.md`).

