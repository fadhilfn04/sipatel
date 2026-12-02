# SIPATEL — FINAL PRE-PRODUCTION REVIEW (Fase 1)

> **Status: REVIEW SAJA — tidak ada migration dieksekusi.**
> Berdasarkan verifikasi read-only aktual (`scripts/verify-final-review.ts`) + audit kode.

---

## 1. MIGRATION 039 — RLS HARDENING

### 1a. Mengapa 30 tabel (bukan 48)?

**Jawaban:** 48 tabel yang ADA di production terbagi:
- **18 tabel sudah RLS AKTIF** sebelum 039: `anggota_kematian` (031), `anggota_kepengurusan` (033), `audit_log` (036), `audit_table_config` (036), `chat_messages` (20260513), `notifications` (20260513), `notification_routing` (20260520), `pengajuan_mutasi_cabang` (029), `pengakhiran_keanggotaan` (032), `provinces`/`regencies`/`districts`/`villages` (007), `master_bank` (018), `master_kategori_bantuan` (022), `master_regional`/`master_witel` (024), `master_tarif_dana_kematian` (020).
- **30 tabel RLS belum aktif** → diaktifkan oleh 039 (9 tabel Prisma + 21 tabel bisnis).
- **`business_rule_documentation` TIDAK ADA di production** (FR2: exists=false) — TIDAK dimasukkan di 039 (fix dari draft yang akan gagal).
- **`batch_operation_log` TIDAK ADA** — RLS diaktifkan oleh 039b saat tabel dibuat.

### 1b. Matriks lengkap 48 tabel

| # | Tabel | RLS Saat Ini | Pasca-039 | Policy | Anon Sel | Alasan Keputusan |
|---|---|---|---|---|---|---|
| 1 | `User` | ❌ off | ✅ ON | 0 | true | **Paling sensitif**: email, hash password, roleId |
| 2 | `UserRole` | ❌ off | ✅ ON | 0 | true | RBAC — 22 role |
| 3 | `UserPermission` | ❌ off | ✅ ON | 0 | true | RBAC — 43+ permission |
| 4 | `UserRolePermission` | ❌ off | ✅ ON | 0 | true | RBAC assignment |
| 5 | `Account` | ❌ off | ✅ ON | 0 | true | NextAuth OAuth |
| 6 | `Session` | ❌ off | ✅ ON | 0 | true | NextAuth (JWT → jarang terpakai) |
| 7 | `VerificationToken` | ❌ off | ✅ ON | 0 | true | NextAuth email verify |
| 8 | `SystemLog` | ❌ off | ✅ ON | 0 | true | Log lama user-management |
| 9 | `SystemSetting` | ❌ off | ✅ ON | 0 | true | Konfigurasi aplikasi |
| 10 | `anggota` | ❌ off | ✅ ON | 0 | true | **Data induk 34.076** (NIK, alamat, rekening) |
| 11 | `anggota_history` | ❌ off | ✅ ON | 0 | true | Arsip lama (0 rows) |
| 12 | `anggota_kematian` | ✅ ON | ✅ ON | 0 | true | 031 — 1 row |
| 13 | `anggota_kepengurusan` | ✅ ON | ✅ ON | 0 | true | 033 — 0 rows |
| 14 | `anggota_mutasi` | ❌ off | ✅ ON | 0 | true | 0 rows |
| 15 | `anggota_perubahan` | ❌ off | ✅ ON | 0 | true | 0 rows |
| 16 | `anggota_rekening` | ❌ off | ✅ ON | 0 | true | 0 rows |
| 17 | `pengajuan_mutasi_cabang` | ✅ ON | ✅ ON | 0 | true | 029 — 0 rows |
| 18 | `pengakhiran_keanggotaan` | ✅ ON | ✅ ON | 0 | true | 032 — 0 rows |
| 19 | `dana_kematian` | ❌ off | ✅ ON | 0 | true | **17 klaim** + 100+ kolom |
| 20 | `dana_kematian_config` | ❌ off | ✅ ON | 0 | true | 2 rows |
| 21 | `dana_kematian_config_history` | ❌ off | ✅ ON | 0 | true | Riwayat konfigurasi |
| 22 | `dana_kematian_status_log` | ❌ off | ✅ ON | 0→0 | true | Untracked (23 rows); policy auth.uid() dihapus (inert) |
| 23 | `dana_sosial` | ❌ off | ✅ ON | 0 | true | 0 rows |
| 24 | `pembayaran_sumbangan` | ❌ off | ✅ ON | 0 | true | 0 rows |
| 25 | `arus_kas` | ❌ off | ✅ ON | 0 | true | 0 rows |
| 26 | `laporan_periode` | ❌ off | ✅ ON | 0 | true | 0 rows |
| 27 | `laporan_periode_dakem` | ❌ off | ✅ ON | 0 | true | 1 row |
| 28 | `nik_master` | ❌ off | ✅ ON | 0 | true | 4 rows |
| 29 | `nik_kepemilikan` | ❌ off | ✅ ON | 0 | true | 4 rows |
| 30 | `master_cabang` | ❌ off | ✅ ON | 0 | true | 0 rows |
| 31 | `master_bank` | ✅ ON | ✅ ON | 3→0 | true | DROP 3 (publik bocorkan; FOR ALL no-op) |
| 32 | `master_kategori_bantuan` | ✅ ON | ✅ ON | 3→0 | true | DROP 3 |
| 33 | `master_regional` | ✅ ON | ✅ ON | 3→0 | true | DROP 3 |
| 34 | `master_tarif_dana_kematian` | ✅ ON | ✅ ON | 3→0 | true | DROP 3 (**bocorkan besaran dana**) |
| 35 | `master_witel` | ✅ ON | ✅ ON | 3→0 | true | DROP 3 |
| 36 | `riwayat_proses_dakem` | ❌ off | ✅ ON | 0 | true | 23 rows — riwayat status |
| 37 | `audit_dana_kematian` | ❌ off | ✅ ON | 0 | true | 41 rows — audit lama |
| 38 | `dokumen_kematian` | ❌ off | ✅ ON | 0 | true | 0 rows (tabel mati) |
| 39 | `perhitungan_dana_kematian` | ❌ off | ✅ ON | 0 | true | 0 rows (tabel mati) |
| 40 | `audit_log` | ✅ ON | ✅ ON | 0 | true | 036 — 19 rows |
| 41 | `audit_table_config` | ✅ ON | ✅ ON | 0 | true | 036 — 26 konfig |
| 42 | `notifications` | ✅ ON | ✅ ON | 1→0 | true | DROP permissive |
| 43 | `chat_messages` | ✅ ON | ✅ ON | 1→0 | true | DROP permissive |
| 44 | `notification_routing` | ✅ ON | ✅ ON | 1→0 | true | DROP permissive |
| 45-48 | wilayah (4) | ✅ ON | ✅ ON | 2→1 | true | KEEP read; DROP manage |


### 1c. Audit API: supabaseAdmin & getActorClient

**59 route memakai `supabaseAdmin`** → audit permission check: **SEMUA 59/59 memiliki permission check** sebelum akses data (requirePermission/requireAnyPermission/guardPermissions/getCurrentUser/getDakemActorContext/getServerSession).

**42 route memakai `getActorClient`** → menulis dengan header aktor (audit trail).

**Mekanisme keamanan tetap bekerja:**
1. Permission check di API → tolak sebelum query DB.
2. Service-role (`bypassrls`) → query yang lolos permission dapat akses data.
3. Prisma (postgres role, `bypassrls`) → NextAuth akses User tanpa terhalang RLS.
4. Anon key → setelah RLS aktif, semua query anon DITOLAK.

### 1d. Simulasi dampak RLS per workflow

| Workflow | Pasca-039 | Bukti |
|---|---|---|
| Signup (credentials) | ✅ | getActorClient (service-role) → INSERT anggota |
| Login (NextAuth) | ✅ | Prisma (postgres, bypassrls) → SELECT User |
| Google sign-in | ✅ | Prisma (bypassrls) → SELECT + profile callback |
| Dashboard | ✅ | supabaseAdmin + permission check |
| Notifikasi | ✅ | supabaseAdmin + getServerSession |
| Upload/preview/download | ✅ | /api/upload & /api/files (service-role) |
| Anggota CRUD | ✅ | getActorClient/supabaseAdmin + permission |
| Dakem workflow | ✅ | getActorClient/supabaseAdmin + Dakem actor |
| Mutasi/Pengakhiran/Kepengurusan | ✅ | getActorClient + permission |
| Audit trail | ✅ | Trigger DB (table owner, tidak terhalang RLS) |
| Chat | ✅ | getServerSession + supabaseAdmin |
| Anon REST langsung | ❌ **DITOLAK** | Ini TUJUAN 039 |

### 1e. Verifikasi 24 policy yang dihapus

| Kategori | Jumlah | Dampak Hapus | Analisis |
|---|---|---|---|
| `service role full access` (notifications, chat, routing) | 3 | Aplikasi tidak terdampak — service-role bypass RLS tanpa policy. Policy TO public = membuka ANON. | **Menutup kebocoran data notifikasi/chat ke publik.** |
| master_* `public read` | 5 | API master-* sudah lewat supabaseAdmin (S1). Frontend tidak query master langsung. | **Menutup bocor besaran dana kematian & data master.** |
| master_* `authenticated view` | 5 | `auth.users` = 1 (tidak ada Supabase Auth). Policy inert. | **None (tidak pernah match).** |
| master_* `managers modify` | 5 | Aplikasi pakai service-role via API. TO authenticated + no users. | **None.** |
| `dana_kematian_status_log` (auth.uid) | 2 | Policy pakai auth.uid() = selalu NULL. Tabel tidak dibaca aplikasi. | **None (inert).** |
| wilayah `authenticated manage` | 4 | Wilayah diakses via API server + API eksternal. Tidak ada mutasi dari aplikasi. | **None.** |

**Kesimpulan:** Tidak ada satu pun policy yang dihapus yang digunakan aplikasi.

---

## 2. MIGRATION 041 — ROLE PENDAFTAR

**Signup Google:** TIDAK berlaku — auto-create sudah dinonaktifkan.
**Signup credentials:** Route memakai `findFirst({ isDefault: true })` → setelah 041: `pendaftar` (0 permission).
**Tidak ada fallback:** signup hanya `findFirst({ isDefault })` → jika pendaftar tidak ada → signup GAGAL (fail-safe).
**Akun existing utuh:** 041 hanya INSERT role baru + pindah isDefault. TIDAK menyentuh User/UserRolePermission.
**Alur aktivasi:** Admin → Manajemen Pengguna → Pengguna → ganti role dari `pendaftar` ke role operasional.

---

## 3. MIGRATION 040 — BACKFILL NEW-6

### 3a. Verifikasi 2 target (FR4 aktual)

| | Anggota A | Anggota B |
|---|---|---|
| `anggota_id` | `25c161b3-96db-43af-b238-d38b25af6468` | `81b8c607-04c4-4da5-bbf8-1d534b458958` |
| `claim_id` | `b8f09a2d-418a-44e9-b479-94c8259c208c` | `9238ae6b-ab25-432e-be9e-32bb9881e421` |
| `tanggal_meninggal` | 2026-07-26 | 2023-07-05 |
| `file_surat_kematian` | ✅ | ✅ |
| `file_sk_pensiun` | ✅ | ✅ |
| Entry kematian existing | ❌ tidak | ❌ tidak |

### 3b. Idempotent & tidak duplikat
- `NOT EXISTS` → INSERT hanya jika belum ada
- `ON CONFLICT DO NOTHING`
- FR5: hanya 2 klaim selesai di seluruh DB → keduanya target

### 3c. Rollback presisi
```sql
DELETE FROM anggota_kematian
WHERE metadata->>'backfill' = 'true'
  AND dicatat_oleh = 'backfill:new6';
```
Hanya menyasar 2 entry backfill — tidak menyentuh entry normal.

### 3d. Trigger W2 tetap berjalan
Migration 040 tidak menyentuh trigger. Business rule tidak berubah.


---

## 4. S4–S5 — STORAGE AUDIT

### 4a. Komponen yang masih menampilkan URL publik

| Komponen | Status | URL Publik |
|---|---|---|
| `DanaKematianDetailModal.tsx` | ✅ MIGRASI (2 link pakai `signedFileUrl()`) | 0 |
| `LaporanPeriodeModal.tsx` | ❌ **BELUM** | 2 (`claim.file_bukti_penyerahan`, `laporan.file_laporan`) |
| `DocumentCard.tsx` / `DocumentGrid.tsx` / `PPVerificationPanel.tsx` / `DanaKematianFormModal.tsx` | Tidak ada link dokumen | 0 |

**Hanya 1 komponen tersisa** — 2 URL di `LaporanPeriodeModal.tsx` perlu diubah ke `signedFileUrl()`.

### 4b. API yang mengakses dokumen
- `/api/upload` — service-role → storage.upload ✅
- `/api/files` — session + permission + signed URL 300s ✅
- `/api/dana-kematian/[id]/documents` — delete → service-role ✅

### 4c. Jumlah objek storage
- `dana-kematian`: 288 objects (public)
- `anggota`: 3 objects (public)

---

## 5. MIGRATION 039b — BATCH OPERATION LOG

**Struktur:** `performed_by VARCHAR(255)` — BUKAN UUID FK → kompatibel Prisma User.id.
**Tidak duplikasi audit:** `logBatchOperation()` SEKALI per operasi; trigger `trg_audit_log_*` TIDAK menempel pada tabel ini; tabel = SUPLEMEN ringkasan massal.
**Import Excel:** `batch-import/route.ts` → `logBatchOperation()` → akan berhasil setelah 039b.

---

## 6. BUG DITEMUKAN & DIPERBAIKI

| # | Bug | Fix |
|---|---|---|
| BUG-1 | 039 menyertakan `business_rule_documentation` yang TIDAK ADA → ALTER TABLE gagal | ✅ Dihapus dari 039 + rollback (30 tabel, bukan 31) |

---

## 7. RISIKO TERSISA

| # | Risiko | Tingkat |
|---|---|---|
| R1 | Anon CRUD masih terbuka (RLS belum aktif) | 🔴 P0 |
| R2 | Signup credentials masih memberi role `user` | 🔴 P0 |
| R3 | Bucket public — dokumen dapat diakses via URL | 🔴 P0 |
| R4 | Staging test belum dijalankan | 🟡 P1 |
| R5 | LaporanPeriodeModal masih 2 URL publik | 🟡 P1 |
| R6 | Gate NEW-6 belum teruji runtime | 🟡 P1 |

---

## 8. STAGING VALIDATION

### Yang DAPAT dilakukan sekarang
| Test | Status |
|---|---|
| TypeScript check | ✅ 0 error |
| 172 automated test | ✅ 172/172 |
| Audit: semua route punya permission check | ✅ 59/59 |
| Audit: 0 import anon client di app/api | ✅ |
| Verifikasi DB read-only (FR1-FR10) | ✅ |

### Yang TIDAK DAPAT dilakukan (butuh staging server)
| # | Skenario | Yang Diverifikasi |
|---|---|---|
| S1 | Login admin → dashboard → seluruh menu | RLS tidak putus alur |
| S2 | PC create dakem → PP verify → selesai | Workflow pasca-RLS |
| S3 | Cabang list anggota (scope) → edit (approval) | Scope data |
| S4 | Signup baru → login → menu kosom | Role pendaftar (041) |
| S5 | Google tidak terdaftar → error | Auto-create disabled |
| S6 | Admin naikkan role → user dapat akses | Alur aktivasi (041) |
| S7 | Import Excel → batch_operation_log terisi | Logging (039b) |
| S8 | Upload → preview via /api/files | Signed URL |
| S9 | Upload → cabang lain coba akses → 403 | Anti cross-anggota |
| S10 | REST anon → seluruh tabel → denied | RLS hardening (039) |
| S11 | Entry kematian → klaim → selesai | Gate NEW-6 |
| S12 | Notifikasi real-time | RLS notifications |

---

## 9. URUTAN DEPLOYMENT PALING AMAN

```
[Prasyarat: staging server berjalan + S1-S12 lulus]

Step 1: 041 (role pendaftar) → verifikasi signup
Step 2: 039b (batch_operation_log) → verifikasi import
Step 3: 039 (RLS hardening) → verify-security-postfix.ts PASS
Step 4: 040 (backfill NEW-6) → verifikasi 2 entry
Step 5: Fix LaporanPeriodeModal (2 URL → signedFileUrl)
Step 6: S5 (bucket private) — PALING AKHIR
```

**Dependensi kritis:**
- 039 TIDAK BOLEH sebelum 041 (signup baru masih dapat role `user`)
- 039 TIDAK BOLEH sebelum staging test lulus
- S5 TIDAK BOLEH sebelum LaporanPeriodeModal dimigrasi

---

## 10. CHECKLIST PASCA-DEPLOYMENT

| # | Item | Cara | Expected |
|---|---|---|---|
| 1 | Anon denied | verify-security-postfix.ts | Exit 0 |
| 2 | Signup → pendaftar | Daftar user baru | roleId = pendaftar |
| 3 | Existing tidak berubah | Login existing | Akses normal |
| 4 | Dashboard | Login admin | Data tampil |
| 5 | Dakem workflow | PC → PP → selesai | Transisi berhasil |
| 6 | Gate entry kematian | Selesaikan tanpa entry | 409 |
| 7 | Import Excel | Import file | batch_operation_log terisi |
| 8 | Dokumen preview | Klik dokumen | Tampil via signed URL |
| 9 | Audit trail | Buka /audit-trail | Entry baru |
| 10 | Notifikasi | Trigger aksi | Muncul & dapat dibaca |
| 11 | 2 backfill | SELECT WHERE backfill | 2 rows |
| 12 | Trigger W2 | Selesaikan klaim baru | meninggal |
| 13 | npm test | npm test | 172/172 |
| 14 | tsc | npx tsc --noEmit | 0 error |

---

## 11. REKOMENDASI GO / NO-GO

| Migration | Rekomendasi | Syarat |
|---|---|---|
| **041** (Role Pendaftar) | ✅ **GO** | Staging test lulus |
| **039b** (Batch Log) | ✅ **GO** | — |
| **039** (RLS Hardening) | ✅ **CONDITIONAL GO** | **WAJIB: staging test S1-S12 lulus** — 172 test ≠ bukti RLS aman |
| **040** (Backfill NEW-6) | ✅ **GO** | — |
| **S5** (Bucket Private) | ❌ **NO-GO** | LaporanPeriodeModal belum dimigrasi + staging test belum lulus |


