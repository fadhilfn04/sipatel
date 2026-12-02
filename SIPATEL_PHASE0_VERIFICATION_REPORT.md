# SIPATEL — FASE 0: Hasil Verifikasi Database Produksi (READ-ONLY)

> **Metode:** script read-only (`scripts/verify-phase0-*.ts`) — hanya SELECT terhadap
> katalog sistem (`pg_class`, `pg_policies`, `pg_indexes`, `information_schema`),
> `COUNT(*)` per tabel, agregat `GROUP BY` tanpa PII, dan probe REST `GET ?limit=1`
> dengan anon key. **Tidak ada INSERT/UPDATE/DELETE/DDL apa pun yang dijalankan.**

---

## 1. VERDICT RINGKAS — Temuan Audit vs Kondisi Produksi

| Temuan Audit | Status | Kondisi Aktual Produksi |
|---|---|---|
| SEC-1 `/api/setup-rbac` tanpa cek role | 🔴 **TERBUKTI (kode)** | Berlaku apa adanya (tidak perlu cek DB) |
| SEC-2 Policy RLS tanpa `TO` di notifications/chat/notification_routing | 🔴 **TERBUKTI** | `roles=[public] cmd=ALL qual=true` pada 3 tabel tsb; probe anon = HTTP 200 DATA TERBACA |
| SEC-3 25 route anon client + RLS bisnis tidak aktif | 🔴 **TERBUKTI — LEBIH PARAH DARI ESTIMASI** | RLS **disabled** pada `anggota`, `dana_kematian`, `dana_sosial`, `pembayaran_sumbangan`, `arus_kas`, `laporan_periode(_dakem)`, `nik_*`, `master_cabang`, `riwayat_proses_dakem`, `audit_dana_kematian`, `dokumen_kematian`, `perhitungan_*`, `anggota_history/mutasi/perubahan/rekening`, `dana_kematian_config*`, **semua tabel Prisma**. GRANT penuh (S/I/U/D) utk `anon` & `authenticated` di **semua 48 tabel**. Probe anon anggota & dana_kematian = 200 → **anon key punya CRUD penuh, termasuk tabel `User` (email + hash password bcrypt)** |
| SEC-4 Policy master data no-op | 🔴 **TERBUKTI** | Policy `TO authenticated FOR ALL USING(true)` di master_*; wilayah: `authenticated ALL` + `public SELECT` |
| DB-1 `dana_kematian` ±100 kolom | 🔴 **TERBUKTI — 116 kolom** | Termasuk 8 kolom untracked: `posisi_proses`, `tanggal_lapor`, `tanggal_lengkap`, `tanggal_verifikasi`, `tanggal_pembayaran`, `tanggal_transfer`, `tanggal_diterima`, `susunan_keluarga` |
| DB-2 double-write audit dakem | 🔴 **TERBUKTI** | `trg_audit_dana_kematian` (I/U/D) + `trg_audit_log_*` + `trg_log_status_change` semua AKTIF; `audit_dana_kematian` 41 rows |
| DB-3 `laporan_periode_dakem` drift | 🔴 **TERBUKTI** | Tabel ADA (11 kolom, 1 row, 2 index) tapi **tidak pernah ada di file migration** |
| DB-4 tabel/views mati | 🟡 **SEBAGIAN + KOREKSI** | `dokumen_kematian` & `perhitungan_dana_kematian`: ADA, **0 rows** (kandidat drop makin kuat). `anggota_backup_002`, `business_rule_documentation`, `batch_operation_log`: **TIDAK ADA di produksi**. Views: 11 dari 16 ada |
| E6 `anggota(user_id)` tanpa index | 🔴 **TERBUKTI** | Tidak ada; hanya 16 index lain |
| E7 search ilike tanpa index tepat | 🔴 **TERBUKTI + KOREKSI** | `idx_anggota_nama_search` = GIN `to_tsvector('indonesian')` (bukan trigram); query `ilike %x%` **tidak memakainya** → seq scan pada 34.071 baris; `pg_trgm` **tidak ter-install** |
| B.3 `idx_anggota_nik` redundan | 🔴 **TERBUKTI** | Duplikat index UNIQUE `anggota_nik_key` |
| 038 trigger anggota_history dihentikan | ✅ **TERBUKTI DITERAPKAN** | Trigger `track_anggota_*` sudah tidak ada; `anggota_history` 0 rows |
| 036 audit terpusat terpasang | ✅ **TERBUKTI** | `trg_audit_log_*` menempel di 26 tabel terdaftar `audit_table_config` (26 rows, semua aktif) |


## 2. TEMUAN BARU dari Verifikasi (tidak terdeteksi dari file migration semata)

| # | Temuan | Tingkat |
|---|---|---|
| **NEW-1** | **Migration 019 TIDAK diterapkan** → kolom `dana_kematian.kode_cabang` TIDAK ADA (probe PostgREST: `42703 column dana_kematian.kode_cabang does not exist`) — padahal `POST /api/dana-kematian` meng-insert `kode_cabang: kodeCabangPengaju` → **pembuatan pengajuan Dana Kematian baru gagal di level DB**. View `dana_kematian_with_cabang` & FK `fk_dakem_kode_cabang` juga tidak ada | 🔴 **P0 — bug fungsional** |
| **NEW-2** | **Migration 025 TIDAK diterapkan** → `batch_operation_log` tidak ada → `logBatchOperation()` di `lib/server/audit-service.ts` **gagal senyap** (insert error 42P01, fallback juga gagal, hanya console.error) | 🔴 P1 — fitur logging rusak |
| **NEW-3** | **Migration 027 (enable RLS tabel bisnis) TIDAK diterapkan** — akar masalah SEC-3 | 🔴 P0 |
| **NEW-4** | Migration `002_merge_status_to_category` & `023_clarify_anggota_status_fields` TIDAK diterapkan (tidak ada `get_kategori_with_status`, `validate_mps_rule`, view terkait) | 🟡 P2 |
| **NEW-5** | **Object DB untracked** (dibuat manual, tanpa file migration): tabel `dana_kematian_status_log` (17 kolom, 23 rows, RLS off), 8 kolom dakem untracked, fungsi `auto_update_member_status_on_claim_complete`, `log_dana_kematian_status_change`, `transfer_nik`, `get_dana_kematian_duration`, `get_dana_kematian_sla_status`, `get_claim_start_date`, `calculate_duration_days`, `update_dana_kematian_updated_at`, trigger `trg_auto_update_member_status` & `trg_log_dana_kematian_status_change` | 🔴 P1 |
| **NEW-6** | **Business logic tersembunyi**: trigger `trg_auto_update_member_status` otomatis set `anggota.status_anggota='meninggal'` saat klaim dakem berubah menjadi `selesai`. **Berpotensi bentrok** dengan alur terdokumentasi (migration 031: status 'meninggal' disinkronkan saat *entry kematian dunia*, bukan saat klaim selesai) — tidak terdokumentasi di migration mana pun | 🔴 P1 — **perlu keputusan bisnis** |
| **NEW-7** | Trigger `trg_log_dana_kematian_status_change` adalah **AFTER trigger yang memodifikasi NEW.*** (posisi_proses, tanggal_lapor, dst) → mutasi tsb **dead code** (tidak berefek); hanya INSERT ke `dana_kematian_status_log` yang berefek — dan tabel itu **tidak dibaca aplikasi** (grep 0 referensi) | 🟡 P2 |
| **NEW-8** | **Kedua storage bucket (`anggota`, `dana-kematian`) PUBLIC** → dokumen sensitif (KTP, SK pensiun, KK, surat kematian, buku rekening) dapat diunduh siapa saja yang memegang URL | 🔴 P0/P1 |
| **NEW-9** | Enum drift tanpa pemakaian data: `status_anggota_enum` +`istri_2/istri_3/anak_2/anak_3`; `sk_pensiun_enum` +`pensiun/anak`; `status_iuran_enum` +`belum_ttd` — data aktual hanya memakai nilai standar (34.071 rows: `pegawai/meninggal`, `tidak_ada`, `iuran`) | 🟢 P3 |
| **NEW-10** | `master_cabang` **0 rows** & **0 dari 34.071 anggota** memiliki `kode_cabang` → modul master-cabang belum dipakai dengan data nyata; scoping cabang di aplikasi memakai `nama_cabang` (string) | 🟡 P2 |
| **NEW-11** | `auth.users` = 1 (praktis tidak ada user Supabase Auth) → policy `TO authenticated` efektif hanya dijangkau service role | 🟢 P3 |

**Kesimpulan drift migration (file vs produksi):**

| Migration | Status di produksi |
|---|---|
| 001, 002_create_dakem, 003_*, 004_*, 005, 006, 007, 008, 009, 010, 011_*, 012, 013, 014, 015, (016 — belum diverifikasi), 017, 018, 020, 021, 022, 023_add_dakem, 024, 026, 027_claim_config, 028, 029, 030*, 031, 032, 033, 034, 035, 036, 037, 038, 20260513, 20260520 | ✅ diterapkan |
| 002_merge_status_to_category | ❌ tidak diterapkan |
| 019_link_dakem_cabang | ❌ **tidak diterapkan (menyebabkan NEW-1)** |
| 023_clarify_anggota_status_fields | ❌ tidak diterapkan |
| 025_create_batch_operation_log | ❌ tidak diterapkan (menyebabkan NEW-2) |
| 027_enable_rls_all_tables | ❌ **tidak diterapkan (menyebabkan SEC-3)** |


## 3. Row Count & Kondisi Data (konteks bisnis)

| Tabel | Rows | Makna |
|---|---|---|
| `anggota` | **34.076** (34.071 aktif) | Data induk nyata — skala sinyalikan urgensi E1/E6/E7 (full-scan dashboard & search) |
| `dana_kematian` | 17 | UAT/awal |
| `riwayat_proses_dakem` | 23 | dipakai trigger + API |
| `audit_dana_kematian` | 41 | ditulis trigger lama (tidak dibaca app) |
| `dana_kematian_status_log` | 23 | untracked, tidak dibaca app |
| `notifications` / `chat_messages` / `notification_routing` | 188 / 13 / 14 | aktif |
| `nik_master` / `nik_kepemilikan` | 4 / 4 | aktif |
| `anggota_kematian` | 1 | fitur baru dipakai 1× |
| `audit_log` / `audit_table_config` | 19 / 26 | audit terpusat baru aktif (aktivitas pasca-036 rendah) |
| `anggota_history` | 0 | arsip kosong |
| `dokumen_kematian`, `perhitungan_dana_kematian` | 0 / 0 | kandidat drop — **terkonfirmasi kosong** |
| `dana_sosial`, `pembayaran_sumbangan`, `arus_kas`, `laporan_periode` | 0 semua | **modul keuangan belum pernah dipakai data nyata** |
| `anggota_perubahan`, `pengakhiran_keanggotaan`, `anggota_kepengurusan`, `pengajuan_mutasi_cabang`, `anggota_rekening`, `anggota_mutasi` | 0 semua | modul workflow baru — belum ada transaksi produksi |
| `master_cabang` | 0 | lihat NEW-10 |
| `laporan_periode_dakem` | 1 | aktif via API |
| `dana_kematian_config` | 2 | konfigurasi dakem aktif (4 tahun + dokumen wajib) |

**Implikasi modul "setengah hidup" (permintaan user #2 — analisis dependensi):**

| Modul | Data | API | Halaman | Menu | Dependensi silang | Rekomendasi |
|---|---|---|---|---|---|---|
| **Keuangan** (dana-sosial, sumbangan, arus-kas, laporan) | **0 rows semua** | Ada (5 grup route) | Ada (11 halaman) | **dicomment** | `audit_table_config` mendaftarkan 5 tabelnya; `arus_kas` punya FK ke dakem/dana_sosial/sumbangan (semua 0 rows); dashboard overview baca `pembayaran_sumbangan` + `arus_kas` (section keuangan → selalu 0/null aman) | **Arsipkan** (git branch) — tidak ada data & tidak ada referensi data nyata; pengaktifan kembali nanti tinggal merge branch + uncomment menu |
| **Dana Sosial** (pelayanan) | 0 rows | Ada | Ada | **dicomment** | sama seperti keuangan (bagian dari modul pelayanan); `arus_kas.dana_sosial_id` FK | **Arsipkan** bersama keuangan |
| **Surat Elektronik** | — | **TIDAK ADA API** | 3 halaman (UI dummy) | **dicomment** | tidak ada sama sekali (0 tabel, 0 API) | **Arsipkan** (paling aman — UI tanpa backend) |

Catatan: mengarsipkan ≠ menghapus data (semua 0 rows) dan tidak menyentuh tabel — hanya kode halaman/API + menu yang dipindah ke branch arsip. `audit_table_config` entry keuangan dapat dibiarkan (trigger tidak menulis apa pun ke tabel kosong).

## 4. Security — Ringkasan Risiko Berdasarkan Bukti

1. **P0 — Anon key = akses CRUD penuh ke seluruh 48 tabel** (RLS off + GRANT all). Termasuk:
   - `User` (email, hash bcrypt), `UserRole*`, `SystemLog`, `SystemSetting` — **seluruh manajemen akun**
   - `anggota` (NIK, alamat, no HP, **norek_bank**) — 34 ribu baris
   - `dana_kematian` (klaim, ahli waris, dokumen), `audit_log` (jejak internal), `dana_kematian_config`, dll.
   Bukti: `G2 RLS_STATUS` + `G4 TABLE_PRIVILEGES` + probe REST anon 200.
2. **P0 — POST /api/dana-kematian rusak** (NEW-1: kolom `kode_cabang` tidak ada) — *bug fungsional*, bukan hanya keamanan.
3. **P0/P1 — bucket storage public** (NEW-8): URL dokumen (KTP/KK/SK/surat kematian/buku rekening) dapat diakses publik tanpa auth.
4. **P1 — double-write audit dakem** + tabel status untracked NEW-5/6/7.
5. **P1 — policy notifications/chat/notification_routing permissive** (SEC-2).
6. **P1 — `/api/setup-rbac`** hanya cek session (SEC-1).


## 5. IMPLEMENTATION PLAN FASE 1 (Direvisi Berdasarkan Kondisi Aktual)

> Urutan disusun ulang: **bug fungsional + kebocoran data didahulukan**, semuanya
> reversibel, dan TIDAK mengubah role/permission/approval/auth aplikasi.

### Fase 1A — Hotfix fungsional (bug NEW-1, segera)
**Masalah:** `POST /api/dana-kematian` gagal karena `kode_cabang` tidak ada di DB.
**Dua opsi (pilih salah satu):**
- **Opsi A (disarankan — kode only, tanpa DDL):** hapus `kode_cabang` dari payload INSERT `app/api/dana-kematian/route.ts` (ganti ke `cabang_pemilik_kode` yang SUDAH ADA & FK-nya valid). Cek juga route `[id]`/`claim`/`verify` untuk referensi `kode_cabang` dakem lainnya. *Rollback: git revert. Validasi: test create dakem di staging.*
- **Opsi B (terapkan migration 019):** menjalankan 019 menambah kolom+FK+view — lebih "lengkap" tapi menambah objek yang sebenarnya redundan (`kode_cabang` vs `cabang_pemilik_kode`).
**Rekomendasi: Opsi A** + catat 019 sebagai "tidak akan diterapkan" di ledger migration.

### Fase 1B — Menutup akses publik anon (SEC-2/SEC-3/NEW-3)
1. **Terapkan migration baru `039_enable_rls_hardening.sql`** (additive, idempotent):
   - `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` untuk seluruh tabel bisnis & tabel Prisma yang belum aktif (daftar lengkap dari G2 — termasuk `anggota`, `dana_kematian`, `User`, `UserRole*`, dll.).
   - **DROP policy** permissive `service role full access` di `notifications`, `chat_messages`, `notification_routing` (tanpa policy + RLS on = deny utk anon/authenticated; service role tetap bypass).
   - Policy master/wilayah: pertahankan `public SELECT` utk wilayah (referensi publik sesuai desain awal) & read-only master — HAPUS bagian `FOR ALL ... USING(true)` utk authenticated (menulis tetap via service role).
   - Prasyarat **WAJIB sebelum enable RLS**: seluruh route yang masih memakai anon client (`import { supabase } from '@/lib/supabase'` — 25 route) sudah dimigrasikan ke `getActorClient()`/`supabaseAdmin`. Kalau tidak, aplikasi akan rusak saat RLS aktif. → urutan kerja: **migrasi route dulu, enable RLS kemudian** (satu rilis).
2. **Migrasi 25 route anon → actor client** (mekenis, per modul, di-cover regression test).
3. **Patch `/api/setup-rbac`**: tambah `requirePermission(PERMISSIONS.MANAGE_PERMISSIONS)`.
4. **Ganti anon key di bundle**: setelah semua route pakai service-side client, `NEXT_PUBLIC_SUPABASE_ANON_KEY` tidak dibutuhkan frontend — pindah ke `SUPABASE_ANON_KEY` (non-public) di `lib/supabase.ts` (file itu menjadi server-only atau dihapus total bila tak ada pemakaian tersisa).
*Rollback: git revert (kode) + `ALTER TABLE ... DISABLE ROW LEVEL SECURITY` / re-CREATE policy (SQL tersimpan). Validasi: probe ulang anon (harus 401/403), test bisnis PC/PP end-to-end, test login.*

### Fase 1C — Storage (NEW-8)
- Ubah bucket `anggota` & `dana-kematian` menjadi **private** + sajikan file via signed URL (endpoint API baru `GET /api/files?path=...` dengan cek permission) — ATAU keputusan bisnis menerima public (dokumen). *Perlu konfirmasi user: apakah dokumen boleh tetap public?* Signed URL = perubahan cara penyajian file di frontend (URL lama di DB tetap valid sebagai path, penyajian via endpoint).
*Rollback: kembalikan public bucket. Validasi: upload+view dokumen dakem.*

### Fase 1D — Perbaikan logging senyap (NEW-2)
- Opsi 1: terapkan migration 025 (create `batch_operation_log` + function) — memulihkan `logBatchOperation()`.
- Opsi 2: bila modul dianggap tidak perlu, hapus pemanggilan `logBatchOperation` + fallback-nya (kode only).
- **Rekomendasi: Opsi 1** (fitur audit operasi massal sesuai desain 036).

### Sesudah Fase 1 — validasi menyeluruh (gerbang sebelum Fase 2)
- `npm test` (172 test) + test manual alur: login, list/create anggota (admin & non-admin), create dakem (PC), verify (PP), mutasi, pengakhiran, kepengurusan, penggantian rekening, audit-trail page, notifikasi.
- Probe ulang anon REST (semua harus denied).
- `scripts/verify-phase0-db.ts` dijalankan ulang sebagai **regression baseline** (RLS on, policy bersih).

## 6. Ketertelusuran Bukti

Semua angka di laporan ini dapat direproduksi dengan:
```
npx tsx scripts/verify-phase0-db.ts              # G1–G23 (utama)
npx tsx scripts/verify-phase0-db-extra.ts        # X1–X4 (object untracked)
npx tsx scripts/verify-phase0-dakem-columns.ts   # 116 kolom dakem
npx tsx scripts/verify-phase0-column-probe.ts    # probe kolom PostgREST
npx tsx scripts/verify-phase0-data-quality.ts    # agregat DQ1–DQ5
```
Script bersifat read-only permanen dan dipertahankan sebagai alat verifikasi regresi antar fase.

## 7. Status "Perlu Investigasi" — SEMUA SELESAI

Dari audit awal, 7 item bertanda [PERLU VERIFIKASI DB]. Hasilnya:
| Item | Hasil |
|---|---|
| RLS tabel bisnis aktif/tidak | ✅ Selesai — tidak aktif (SEC-3/NEW-3) |
| Policy list lengkap | ✅ Selesai — G3 |
| Row count kandidat dead-table | ✅ Selesai — G5 (2 tabel tidak ada, 2 tabel kosong) |
| Struktur `laporan_periode_dakem` | ✅ Selesai — G6 (11 kolom + 2 index) |
| Index `anggota(user_id)` | ✅ Selesai — tidak ada |
| Eksistensi views | ✅ Selesai — 11/16 |
| Definisi object untracked | ✅ Selesai — X3/X4 (incl. business logic tersembunyi NEW-6) |

Satu-satunya item tersisa yang bukan verifikasi melainkan **keputusan bisnis**:
1. NEW-6: trigger `trg_auto_update_member_status` (set anggota 'meninggal' saat klaim selesai) — dipertahankan, atau dinonaktifkan agar sinkron dengan desain 031 (entry kematian sebagai sumber tunggal)?
2. NEW-8: bucket public vs private+signed URL.
3. Opsi hotfix NEW-1: Opsi A (kode) vs Opsi B (migration 019).



