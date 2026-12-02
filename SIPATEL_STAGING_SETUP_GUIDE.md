# SIPATEL — STAGING ENVIRONMENT SETUP GUIDE (Command-Based)

> **Tidak ada resource berbayar dibuat. Tidak ada akun Supabase diubah.**
> **Semua operasi staging lewat `npm run staging:*` — TIDAK memakai `.env.local`.**

---

## 1. PRINSIP ISOLASI

| Aturan | Implementasi |
|---|---|
| Tidak memakai/menimpa `.env.local` | Staging memakai **`.env.staging.local`** (ter-ignore git via `.env*.local`) |
| Command khusus staging | `staging:verify`, `staging:db:empty-check`, `staging:prisma:push`, `staging:dev`, `staging:seed:accounts`, `staging:seed:data`, `staging:security`, `staging:review`, `build:staging` |
| Semua script baca env yang SAMA | Runner `scripts/staging/run-with-staging-env.mjs` memuat `.env.staging.local` lalu spawn command (Prisma/seed/Next.js mewarisi env yang sama) |
| Safety guard sebelum tulis | Verifikasi **Project Ref + DATABASE_URL + DIRECT_URL + Supabase URL** konsisten; tolak production/identitas tak terverifikasi |
| Identitas wajib | `STAGING_SUPABASE_PROJECT_REF` wajib & harus muncul di ketiga koneksi |
| Tanpa secret di log | Log hanya host, ref, status `ada/kosong` — **tidak pernah nilai key/password** |
| `db push` hanya DB kosong | `staging:prisma:push` memakai `--require-empty-db` → `check-empty-db.ts` dulu; **batal bila ada tabel** |
| Belum eksekusi apa pun | Tidak ada seed/migration dijalankan sebelum persetujuan Anda |

**Bukti guard (diuji, tanpa DB):**

| Skenario | Hasil |
|---|---|
| `.env.staging.local` tidak ada | ❌ REFUSE |
| Ref production (`waqkapbcrassolyunykl`) | ❌ REFUSE |
| `DIRECT_URL` beda ref | ❌ REFUSE |
| Placeholder `<...>` belum diisi | ❌ REFUSE |
| Seed/empty-check dijalankan langsung | ❌ REFUSE |
| Env staging valid & konsisten | ✅ LULUS (tanpa secret) |

---

## 2. COMMAND STAGING

```bash
# 0) Sekali: buat file env staging
cp .env.staging.local.example .env.staging.local
#    isi <PLACEHOLDER> dari Supabase STAGING
#    STAGING_SUPABASE_PROJECT_REF = Settings → General → Reference ID

# 1) Verifikasi env + guard (tanpa menyentuh DB)
npm run staging:verify

# 2) Pastikan DB staging KOSONG (read-only)
npm run staging:db:empty-check

# 3) Buat tabel Prisma (DIBLOKIR bila DB tidak kosong)
npm run staging:prisma:push

# 4) Migration SQL bisnis di Supabase SQL Editor staging (lihat §3a)

# 5) Seed data uji (dummy)
npm run staging:seed:accounts
npm run staging:seed:data

# 6) Jalankan aplikasi dengan env staging
npm run staging:dev
#    http://localhost:3000 — admin@staging.sipatel.test / Staging2026!
#    POST /api/setup-rbac (permissions RBAC)

# 7) Security regression (pasca 039)
npm run staging:security
```

**Dev/production TIDAK berubah:** `npm run dev` tetap membaca `.env`/`.env.local`.


---

## 3. URUTAN BOOTSTRAP DATABASE STAGING

> Prinsip: **Prisma dulu** (tabel `User`/`UserRole`/…), lalu SQL bisnis, lalu migration baru.

| # | Tahap | Media |
|---|---|---|
| 1 | Buat Supabase project staging (kosong) | Dashboard (manual, plan Free) |
| 2 | Buat bucket `anggota` & `dana-kematian` (public) | Dashboard Storage |
| 3 | `npm run staging:verify` | Lokal |
| 4 | `npm run staging:db:empty-check` (harus 0 tabel) | Lokal |
| 5 | `npm run staging:prisma:push` — **wajib sebelum SQL 013** | Lokal |
| 6 | SQL migration bisnis (§3a) | Supabase SQL Editor |
| 7 | `npm run staging:seed:accounts` | Lokal |
| 8 | `npm run staging:seed:data` | Lokal |
| 9 | `npm run staging:dev` → login admin → `POST /api/setup-rbac` | Lokal |
| 10 | Migration testing baru: **039b → 041 → 039 → 040** (+ rollback test) | SQL Editor |
| 11 | S1–S12 | Browser |

### 3a. Urutan SQL migration bisnis (mirror production)

Jalankan **hanya** migration yang TERAPKAN di production (Fase 0):

```
001, 002_create_dakem, 003_anggota_history, 003_dana_sosial,
003_pembayaran_sumbangan, 004_add_kode_cabang, 004_create_arus_kas,
005_laporan_periode, 006_enhance_dakem, 007_wilayah, 008_nik,
009, 010, 011_enhance, 011_fix_audit_typo, 012, 013 (butuh tabel Prisma),
014, 015, 016, 017, 018, 020, 021, 022, 023_add_dakem_statuses, 024,
026, 027_dakem_claim_config, 028, 029, 030, 031, 032, 033, 034, 035,
036, 037, 038, 20260513_chat, 20260513_notifications, 20260520_routing
```

**JANGAN dijalankan** (tidak diterapkan di production):
`002_merge_status_to_category`, `019_link_dakem_cabang`, `023_clarify_anggota_status_fields`,
`025_create_batch_operation_log`, `027_enable_rls_all_tables`.

**Migration baru (diuji §4):** `20260212_039b` → `20260212_041` → `20260212_039` → `20260212_040`.

---

## 4. PROSEDUR MIGRATION TESTING (di staging)

### 4a. 041 — Role Pendaftar
| Langkah | Expected |
|---|---|
| Jalankan `20260212_041_...sql` | Sukses |
| `SELECT slug FROM "UserRole" WHERE "isDefault"=true` | `pendaftar` |
| Permission role pendaftar | 0 |
| Signup baru → cek role | pendaftar |
| Login akun baru → menu kosong | PASS |
| Rollback test | isDefault kembali `user` |

### 4b. 039b — Batch Operation Log
| Langkah | Expected |
|---|---|
| Jalankan `20260212_039b_...sql` | CREATE TABLE, RLS ON |
| Import Excel (via staging:dev) | batch_operation_log terisi, `performed_by` = UUID Prisma |
| Tidak ada duplikasi audit | 1 batch row |
| Rollback: DROP TABLE | hilang |

### 4c. 039 — RLS Hardening (paling kritis)
| Langkah | Expected |
|---|---|
| Prasyarat 041 + 039b aktif | ✓ |
| Jalankan `20260212_039_...sql` | Sukses (30 tabel + 24 policy drop + 4 wilayah retain) |
| `npm run staging:security` | **EXIT 0** |
| Semua menu/workflow tetap jalan | PASS |
| Rollback (`039_rollback.sql`) → ulang | RLS off → jalankan ulang sukses |

### 4d. 040 — Backfill (DIPERKETAT)
| Langkah | Expected |
|---|---|
| Sebelum: 2 target belum punya entry | FR4 = 2 |
| Jalankan `20260212_040_...sql` | 2 INSERT (ID spesifik) |
| Metadata: backfill=true, version=1, klaim_id | ✓ |
| Idempotent: jalankan ulang | 0 INSERT baru |
| Rollback (6-guard: ID + dicatat_oleh + flag + version + audit + skip) | 2 entry terhapus iff belum berubah |
| Trigger W2 tetap aktif | ✓ |

---

## 5. TEST ACCOUNTS & DATA DUMMY

| Email | Role | Permission |
|---|---|---|
| admin@staging.sipatel.test | admin | 26 |
| pp_kepala@staging.sipatel.test | pp_kepala | 19 |
| pp_staff@staging.sipatel.test | pp_staff | 13 |
| pc_kepala@staging.sipatel.test | pc_kepala | 12 |
| pc_staff@staging.sipatel.test | pc_staff | 8 |
| pendaftar@staging.sipatel.test | pendaftar | **0** |

Password semua: `Staging2026!`. Anggota dummy: NIK `TEST00000001`–`TEST00000010` (lintas cabang
JAKARTA PUSAT/TIMUR/BANDUNG/SURABAYA). Dakem: 1 selesai (dengan entry kematian) + 1 draft (tanpa entry).

---

## 6. S1–S12 (ringkas)

| # | Skenario | Akun |
|---|---|---|
| S1 | Login admin → dashboard | admin |
| S2 | Dakem PC→PP→selesai | pc_staff + pp_kepala |
| S3 | Scope cabang | pc_staff |
| S4 | Signup → pendaftar | baru |
| S5 | Google tdk terdaftar → error | Google |
| S6 | Admin aktivasi role | admin |
| S7 | Import Excel logging | admin |
| S8 | Upload → preview signed URL | pc_staff |
| S9 | Anti cross-anggota | pc_staff |
| S10 | REST anon denied | anon |
| S11 | Gate entry kematian (409) | pc_staff |
| S12 | Notifikasi | admin |

---

## 7. YANG SAYA BUTUHKAN DARI ANDA

1. **Buat Supabase staging** (Free) → kirim **STAGING_PROJECT_REF**
2. **Isi `.env.staging.local`** dari contoh
3. **Setujui** langkah berikutnya

Saya **tidak** menjalankan seed/migration apa pun sampai Anda memberikan Ref ID & persetujuan.

