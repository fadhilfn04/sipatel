# FASE 1 — Sesi 3: Persiapan Eksekusi (A2 + NEW-6 + S3 + S4 + S6)

> **SEMUA migration DRAFT — belum dieksekusi ke production.**
> Perubahan KODE: A2 Opsi A (Google auto-create off) + NEW-6 (tutup pintasan
> + gate entry kematian) + S4 (endpoint /api/files).
> Testing: TSC 0 error, 172/172 PASS.

---

## 1. PERUBAHAN KODE (dieksekusi & tervalidasi)

### 1a. A2 — Opsi A: Nonaktifkan Auto-Create Google ✅

**File:** `app/api/auth/[...nextauth]/auth-options.ts`
- Callback `profile()` Google: user tidak terdaftar → **TOLAK** ("Akun belum
  terdaftar...") — tidak lagi membuat `User` baru `ACTIVE` dengan role default
  (yang memiliki `view/manage_keanggotaan`).
- Percobaan sign-in Google tak terdaftar **tercatat di `audit_log`**
  (action `LOGIN_FAILED`, provider: google).
- 38 user existing **tidak tersentuh**; mapping role/permission tidak berubah.

### 1b. NEW-6 — Tutup Pintasan + Gate Entry Kematian ✅

**File (3):**
- `lib/workflow/dana-kematian-state-machine.ts` — transition legacy
  `penyaluran → selesai` **DIHAPUS**.
- `lib/workflow/dana-kematian-transitions.ts` (backend mirror) —
  `penyaluran: ['terima_ahli_waris', 'ditolak']`.
- `app/api/dana-kematian/[id]/route.ts` PUT — **GATE BARU**:
  transisi ke `selesai` **DITOLAK (409, ENTRY_KEMATIAN_REQUIRED)** bila
  `anggota_id` terisi tetapi tidak ada baris `anggota_kematian` aktif.
  Pencatatan kematian tetap **proses terpisah** (tidak otomatis dari pengajuan).

### 1c. S4 — Endpoint `/api/files` + Signed URL ✅

**File (2 baru + 1 edit):**
- `app/api/files/route.ts` — GET `/api/files?bucket=<...>&path=<...>`:
  session wajib → permission per bucket → validasi path ketat (anti-traversal)
  → signed URL 300 detik → 302 redirect.
- `lib/utils/signed-file-url.ts` — helper `signedFileUrl(storedUrl)`.
- `components/dana-kematian/DanaKematianDetailModal.tsx` — 2 link dokumen
  kini memakai `signedFileUrl()` → melewati endpoint (session+permission+signed).

**Catatan scope:** integrasi helper ke SEMUA komponen dokumen (DocumentCard,
DetailModal anggota, dst.) menyusul di Fase 3 — endpoint sudah siap.

---

## 2. MIGRATION DRAFT (TIDAK DIEKSEKUSI — menunggu persetujuan)

| # | File | Tujuan | Rollback |
|---|---|---|---|
| **039** | `20260212_039_enable_rls_hardening.sql` | RLS ON (31 tabel) + DROP 24 policy permissive + RETAIN 4 wilayah | `20260212_039_rollback.sql` |
| **039b** | `20260212_039b_create_batch_operation_log.sql` | `batch_operation_log` TANPA FK (Prisma User.id) → pulihkan `logBatchOperation()` | `DROP TABLE` (kosong) |
| **040** | `20260212_040_backfill_anggota_kematian_new6.sql` | Backfill 2 anggota dari klaim terverifikasi → `anggota_kematian` | `DELETE WHERE metadata->>'backfill'='true'` |
| **041** | `20260212_041_a2_least_privilege_role_default.sql` | Role `pendaftar` (0 permission) jadi default utk signup baru; akun lama utuh | `UPDATE isDefault` + `DELETE role` |

Semua idempotent + guard (039: `DROP POLICY IF EXISTS`; 040: verify count=2).


## 3. HASIL TESTING

| Batch | tsc | npm test |
|---|---|---|
| A2 Opsi A (Google) | 0 error | 172/172 |
| NEW-6 (pintasan + gate) | 0 error | 172/172 |
| S4 (endpoint /api/files) | 0 error | 172/172 |
| **TOTAL** | **0 error** | **172/172** |

## 4. RISIKO & CATATAN

1. **039 belum dieksekusi** — anon CRUD penuh masih terbuka (SEC-3).
   Prasyarat staging smoke test belum dijalankan (butuh server berjalan).
2. **A2 Bagian B**: signup credentials masih membuat user ACTIVE dengan
   role `user` (view/manage_keanggotaan). Migration 041 (pendaftar) siap
   setelah persetujuan.
3. **S5 (bucket private)**: menunggu komponen tampilan dokumen bermigrasi
   ke `signedFileUrl()` — endpoint siap; komponen menyusul di Fase 3.
4. **Migration 040**: siap setelah persetujuan — data terverifikasi
   (2 klaim dengan tanggal + surat kematian + SK pensiun).

## 5. ROLLBACK (per bagian, independen)

| Perubahan | Rollback |
|---|---|
| A2 Google auto-create | `git revert` (kode murni) |
| NEW-6 pintasan + gate | `git revert` (kode) |
| S4 endpoint /api/files | `git revert` (kode) |
| Migration 039/039b/040/041 | **Jalankan file rollback SQL** (tersimpan) |

## 6. URUTAN EKSEKUSI YANG DIANJURKAN (setelah persetujuan)

1. **041** (A2 role default) → smoke test signup
2. **039b** (batch_operation_log) → smoke test import Excel
3. **039** (RLS hardening) → `npx tsx scripts/verify-security-postfix.ts` harus PASS
4. **040** (backfill NEW-6) → verifikasi 2 entry kematian baru
5. **S5** (bucket private) — hanya setelah seluruh komponen dokumen
   bermigrasi ke `signedFileUrl()`

