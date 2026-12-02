# SIPATEL — Technical Optimization Audit (Read-Only)

> **Status: AUDIT SAJA — TIDAK ADA PERUBAHAN KODE / SKEMA / DATA.**
> Laporan ini disusun 100% dari pemeriksaan source code (105 API routes, 131 halaman,
> 48 file SQL migration, seluruh lib/services/hooks/components) dan test suite yang ada.
> Tidak ada query yang dijalankan ke database produksi. Semua temuan yang bergantung
> pada kondisi *aktual* database ditandai **[PERLU VERIFIKASI DB]**.

---

## 0. Ringkasan Eksekutif

| Aspek | Kondisi |
|---|---|
| Arsitektur data | **Hybrid**: Prisma ORM hanya untuk modul User/RBAC/NextAuth (9 tabel); seluruh tabel bisnis dikelola via **raw SQL migrations manual** + **Supabase JS client** (bukan Prisma) |
| Tabel bisnis (SQL migrations) | ±35 tabel + 16 views + ±20 function/trigger |
| API routes | 105 `route.ts` |
| Halaman | 131 `page.tsx` → **±41 halaman bisnis SIPATEL, ±84 halaman demo Metronic tidak terpakai** |
| Total baris TS/TSX (app/components/lib/hooks) | ±153.000 baris |
| Test | 172 unit test — **semua PASS** (`npm test`) |

**Temuan paling penting (detail di bagian F):**
1. **P0 (terbukti dari kode):** `POST /api/setup-rbac` hanya mengecek "sudah login", tidak mengecek role — user biasa dapat memicu perubahan assignment permission.
2. **P0 (terbukti dari kode):** Policy RLS `USING (TRUE)` tanpa klausa `TO` pada `chat_messages`, `notifications`, `notification_routing` → berlaku untuk **semua role termasuk anon**; anon key bersifat `NEXT_PUBLIC_` (ter-embed di bundle frontend) → data notifikasi internal bisa dibaca/ditulis publik.
3. **P0 (perlu verifikasi DB, indikasi kuat):** 25 route masih memakai **anon client** (`lib/supabase.ts`) untuk baca/tulis tabel bisnis. Alur bisnis berjalan → mengindikasikan **RLS (migration 027) kemungkinan TIDAK diterapkan di produksi** → anon key berpotensi punya akses penuh ke data anggota (NIK, alamat, rekening).
4. **P1:** `dana_kematian` adalah tabel raksasa **±100 kolom** dengan duplikasi semantik berlapis (timeline ganda, flag ganda, snapshot ganda) + 6 trigger per UPDATE + over-indexing.
5. **P1:** Dead code signifikan: `lib/workflow/dana-kematian-workflow-service.ts` (693 baris, 0 importir), `components/anggota/MemberFormModalTabbed.tsx` (46KB, 0 importir), ±84 halaman demo, 16 views DB tidak terpakai, 4 tabel bisnis tidak terpakai.
6. **P1:** Schema drift — `laporan_periode_dakem` dipakai API tetapi **tidak pernah didefinisikan** di file migration; penomoran migration ganda (002, 003, 004, 011, 023, 027, 20260513).
7. **P2:** Dashboard overview melakukan agregasi full-table di JavaScript + polling 30–60 detik.
8. **P2:** Validasi input API manual & tidak konsisten; Zod ter-install tapi hanya dipakai form demo Metronic; `any` tersebar di route penting.

---

## A. DATABASE INVENTORY

### A.1 Tabel dikelola Prisma (schema.prisma) — semua AKTIF

| Tabel | Fungsi | Status |
|---|---|---|
| `User` | Akun login (NextAuth) | Dipakai (login, user-management, audit actor) |
| `UserRole` / `UserPermission` / `UserRolePermission` | RBAC | Dipakai intensif |
| `Account` / `Session` / `VerificationToken` | NextAuth adapter | `Account`/`VerificationToken` dipakai alur OAuth/verify; `Session` tidak efektif (strategy JWT) — wajar disimpan untuk adapter |
| `SystemLog` | Log lama user-management | Dipakai `services/system-log.ts`; sudah di-bridge ke `audit_log` |
| `SystemSetting` | Setting aplikasi | Dipakai user-management/settings |

### A.2 Tabel bisnis (supabase/migrations) — status penggunaan aktual

**DIPAKAI AKTIF (dipertahankan):**

| Tabel | Migration | Pemanggil aktif (contoh) |
|---|---|---|
| `anggota` | 001, 014, 022, 023, 032, 035 | 37 file (API anggota, dashboard, dakem, mutasi, dst.) |
| `dana_kematian` | 002, 006, 009, 011, 019, 020, 023, 026, 027 | 19 file |
| `dana_sosial` | 003 | 6 file — menu disembunyikan tapi API+halaman hidup |
| `pembayaran_sumbangan` | 003 | 4 file |
| `arus_kas` | 004 | 5 file |
| `laporan_periode` | 005 | 4 file |
| `laporan_periode_dakem` | **TIDAK ADA di migrations** [PERLU VERIFIKASI DB] | 2 file API aktif — **schema drift** |
| `anggota_perubahan` | 027, 028, 035 | 6 file (approval create/edit/hapus/rekening) |
| `anggota_mutasi` | 027 | 2 file (append-only riwayat mutasi) |
| `anggota_kematian` | 031 | 4 file (entry meninggal dunia) |
| `pengakhiran_keanggotaan` | 032 | 6 file |
| `anggota_kepengurusan` | 033, 034 | 5 file |
| `anggota_rekening` | 035 | 2 file + RPC `apply_penggantian_rekening` |
| `pengajuan_mutasi_cabang` | 029, 030 | 4 file |
| `audit_log` + `audit_table_config` | 036, 037 | 5 file + trigger DB — **inti audit trail** |
| `dana_kematian_config` (+`_history`) | 027 | config + riwayat |
| `riwayat_proses_dakem` | 006, 010, 012 | ditulis **trigger** `trg_log_status_change`; dibaca 4 route API (verify, documents, claim, duration) |
| `master_cabang`, `master_bank`, `master_regional`, `master_witel`, `master_tarif_dana_kematian`, `master_kategori_bantuan` | 014, 018–024 | API master-* aktif |
| `provinces`, `regencies`, `districts`, `villages` | 007 | API wilayah aktif |
| `nik_master`, `nik_kepemilikan` | 008, 014 | API nik-kepemilikan aktif |
| `notifications`, `notification_routing` | 20260513, 20260520 | hook polling + create-notification |
| `chat_messages` | 20260513 | use-chat (fitur chat) |
| `batch_operation_log` | 025, 036 | `lib/server/audit-service.ts` (logBatchOperation) |

**TIDAK / TIDAK LAGI DIPAKAI APLIKASI:**

| Tabel | Bukti | Rekomendasi |
|---|---|---|
| `anggota_backup_002` | 0 referensi kode; artefak backup migration 002 | **Hapus** (setelah verifikasi isi via DB) — kandidat paling aman |
| `anggota_history` | Trigger dihentikan migration 038; API history sudah baca `audit_log` (fallback legacy hanya bila 036 belum jalan) | **Arsip** — pertahankan data; kandidat drop jangka panjang setelah 036 terverifikasi berjalan |
| `dokumen_kematian` | Satu-satunya referensi: `dana-kematian-workflow-service.ts` yang **dead code** (0 importir). Tidak ada route/service hidup yang INSERT/SELECT | **[PERLU VERIFIKASI DB: cek row count]** — kemungkinan besar tidak terpakai |
| `perhitungan_dana_kematian` | Idem — hanya dead code | Idem |
| `audit_dana_kematian` | **Ditulis otomatis oleh trigger** `trg_audit_dana_kematian` (006/011), tetapi **tidak pernah dibaca** aplikasi hidup (audit dibaca dari `audit_log`) | Duplikasi audit — kandidat hentikan trigger (lihat B.4) |
| `business_rule_documentation` | 0 referensi kode; tabel dokumentasi internal | Dipertahankan sebagai dokumentasi hidup ATAU pindahkan isinya ke `docs/` |

### A.3 Views — 16 view, SEMUA tidak dipakai kode (0 referensi)

`v_dana_kematian_summary`, `v_dana_kematian_processing_time`, `v_dana_kematian_kelengkapan_dokumen`, `v_dakem_timeline`, `v_dakem_performance`, `v_dakem_reconciliation`, `dana_kematian_with_cabang`, `dana_sosial_active`, `master_cabang_with_audit`, `nik_kepemilikan_with_audit`, `anggota_status_documentation`, `active_kategori_bantuan`, `master_cabang_with_witel_regional`, `batch_operation_history`, `batch_operation_summary`, `recent_batch_operations`

### A.4 Function/Trigger inventaris

- `update_updated_at_column()` — **didefinisikan ulang ≥5 kali** di migration berbeda (001, 007, 029, 032, 033) — redundan namun idempotent.
- Audit terpusat (036): `audit_log_row()`, `audit_attach/detach/attach_all()`, `audit_mask_text`, `audit_transform_row`, `audit_changed_fields`, `audit_request_context` — **inti, jangan diubah**.
- Dakem: `log_dana_kematian_transition` (aktif, menulis `riwayat_proses_dakem`), `audit_dana_kematian_changes` (aktif, menulis tabel yang tak pernah dibaca), `calculate_total_processing_days`, `validate_timeline_sequence`, `update_komunikasi_terakhir`.
- Lainnya: `get_kategori_with_status` (legacy 002, kemungkinan tak terpakai), `validate_mps_rule` (tidak dipanggil dari kode), `get_applicable_tarif`, `validate_dana_kematian_amount` (validasi DB — API tidak memanggilnya; enforcement tarif hanya sebagian), `apply_penggantian_rekening` (RPC transaksional — **dipakai** `anggota-rekening-service`), `update_audit_updated_by` (membaca GUC `request.user.id` yang tidak pernah di-set aplikasi → efektif no-op).

---

## B. REDUNDANCY ANALYSIS

### B.1 Tabel dengan tumpang tindih fungsi

| Kelompok | Tabel | Analisis |
|---|---|---|
| **Audit/History berlapis** | `audit_log` (036, terpusat) vs `audit_dana_kematian` (006) vs `anggota_history` (003, dihentikan 038) vs `SystemLog` (Prisma) | `audit_log` adalah sumber tunggal yang benar. `audit_dana_kematian` masih ditulis trigger lama → **double-write setiap update dakem**. `SystemLog` di-bridge ke `audit_log` (by design — dipertahankan). |
| **Riwayat status dakem** | `riwayat_proses_dakem` vs `audit_log` | `riwayat_proses_dakem` masih DIBACA API (timeline verifikasi) → **dipertahankan** sebagai domain history (keputusan eksplisit migration 036). |
| **Dokumen dakem** | kolom `file_*` di `dana_kematian` (14+ kolom) vs tabel `dokumen_kematian` | Praktis saat ini semua dokumen disimpan sebagai kolom `file_*` + flag `dokumen_*_verified` + `document_metadata` JSONB. Tabel `dokumen_kematian` tidak dipakai. |
| **Snapshot anggota di tabel transaksi** | `nama_anggota`, `nik`, `nama_cabang`, `kode_cabang` di `pengajuan_mutasi_cabang`, `pengakhiran_keanggotaan`, `anggota_kepengurusan`, `pembayaran_sumbangan`, `dana_kematian` | **By design** (snapshot tahan perubahan data induk — dikomentari eksplisit di migration 029/032/033). **Bukan redundansi yang harus dihilangkan**; konsekuensinya: selalu isi snapshot saat insert (sudah demikian di service). |

### B.2 Redundansi kolom pada `dana_kematian` (tabel terlebar, ±100 kolom)

**Duplikasi semantik terbukti (dua kolom menyimpan makna yang sama):**

1. **Timeline ganda** — `waktu_0`…`waktu_7` (011) DUPLIKAT semantik dengan tanggal bisnis: `tanggal_lapor_keluarga`≈waktu_0, `cabang_tanggal_awal_terima_berkas`≈waktu_1, `cabang_tanggal_kirim_ke_pusat`≈waktu_2, `pusat_tanggal_validasi`≈waktu_3, `pusat_tanggal_selesai`≈waktu_4, `tanggal_transfer_dana`≈waktu_5, `tanggal_penyaluran_actual`/`cabang_tanggal_serah_ke_ahli_waris`≈waktu_6, `tanggal_laporan_lengkap`≈waktu_7. Migration 011 sendiri mem-backfill satu dari yang lain.
2. **Flag workflow ganda** — `status_proses` (enum — sumber kebenaran, dipakai state machine) DUPLIKAT oleh boolean: `is_validated_pc`, `is_validated_pp`, `is_approved`, `is_funds_transferred`, `is_delivered`, `is_reported` (011). Dua sumber kebenaran untuk satu state → risiko inkonsistensi.
3. **Penolakan ganda** — `rejection_reason`+`rejection_category`+`can_resubmit`+`resubmission_deadline` (011) vs `alasan_penolakan`+`dokumen_kurang` (006) vs `pusat_catatan_verifikasi` (027).
4. **Metode penyaluran ganda** — `metode_penyaluran` ('transfer'/'tunai', 006) vs `metode_penyaluran_actual` ('cash'/'transfer', 011) — nilai enum berbeda untuk konsep yang sama.
5. **Verifikasi dokumen ganda** — 10 kolom `dokumen_*_verified` (011/026) vs `document_metadata` JSONB yang juga menyimpan keterangan/status dokumen.
6. **Data anggota snapshot** — `nama_anggota`, `status_anggota`, `status_mps` (+`nikap`, `tempat_meninggal`) — by design (lihat B.1), dipertahankan.

**Kolom legacy free-text yang sudah punya pengganti FK (transisi belum selesai):**
- `anggota.kategori_bantuan` (teks) vs `kategori_bantuan_id` (FK, 022)
- `master_cabang.area_regional/area_witel` (teks) vs `regional_id/witel_id` (FK, 024)
- `anggota.cabang_area_regional/cabang_area_witel` (cache denormalisasi — by design untuk snapshot historis)
- `dana_kematian.cabang_asal_melapor` (teks) vs `kode_cabang` (FK, 019)
- `anggota.nama_bank` (teks) vs `master_bank` (018 — FK `kode_bank` hanya dipasang di `anggota_rekening`, tidak di `anggota`)
- `nik_kepemilikan.anggota_id` VARCHAR(255) free-text vs `heir_anggota_id`/`source_anggota_id` UUID FK (014) — **inkonsistensi tipe yang nyata**

**Anomali kecil terbukti:**
- `laporan_periode.dibuat_olez` — typo (seharusnya `dibuat_oleh`), propagasi ke `lib/supabase.ts` & API.
- `posisi_kepengurusan_enum` dibuat (001) tapi kolomnya VARCHAR — enum yatim.
- `anggota.status_kepesertaan` VARCHAR bebas — makna tumpang tindih dengan `status_keanggotaan` (032).
- `arus_kas.saldo_awal/saldo_akhir` — saldo berjalan disimpan per baris (denormalisasi, rawan race saat insert bersamaan).
- `idx_anggota_kategori_status_combined` (expression index, 002) — utility meragukan.
- `master_tarif_dana_kematian`: validasi DB (`validate_dana_kematian_amount`) tidak dipanggil API — enforcement tarif hanya sebagian.

### B.3 Index audit

**Redundan/inefektif (terbukti dari definisi):**
- `idx_anggota_nik` — duplikat index dari UNIQUE constraint `nik`.
- `idx_dakem_tahun_meninggal`, `idx_pembayaran_bulan`, `idx_arus_kas_bulan`, `idx_arus_kas_tahun`, `idx_laporan_bulan`, `idx_laporan_tahun` — expression index `EXTRACT(...)` yang tidak match pola query PostgREST (filter via `.eq/.gte` pada kolom mentah).
- `idx_dana_kematian_waktu_0`…`waktu_7` (8 partial index), `is_validated_pc`, `is_validated_pp`, `komunikasi_status`, `sla_status`, `can_resubmit` — over-indexing pada tabel yang paling sering di-UPDATE; setiap UPDATE menulis ±15 index + menjalankan 6 trigger.
- `idx_dakem_not_deleted` / `idx_pembayaran_not_deleted` / `idx_arus_kas_not_deleted` — index pada `id` WHERE deleted_at IS NULL: bernilai rendah (PK sudah terindex).

**Index yang HILANG (dari pola query aktual):**
- `anggota(user_id)` — dipakai dashboard scope + GET /api/anggota (filter cabang per user) → seq scan per request non-admin. [PERLU VERIFIKASI DB]

### B.4 Duplikasi penulisan audit per UPDATE dakem (terbukti)

Setiap `UPDATE dana_kematian` menjalankan berurutan:
`trg_update_dakem_updated_at` → `trg_calculate_processing_days` → `trg_validate_timeline_sequence` → `trg_update_komunikasi_terakhir` (kondisional) → `trg_log_status_change` (menulis `riwayat_proses_dakem`) → `trg_audit_dana_kematian` (menulis `audit_dana_kematian`) → `trg_audit_log_upd` (menulis `audit_log` via 036).

= **3 tabel history per perubahan**. Yang dibaca aplikasi hanya `audit_log` dan `riwayat_proses_dakem`.

---

## C. PROPOSED DATABASE STRUCTURE (usulan — belum diimplementasikan)

**Prinsip:** *tidak mengubah business rule, workflow, hak akses, dan mekanisme audit history yang berjalan.* Semua perubahan bersifat: (1) menghentikan penulisan yang tidak pernah dibaca, (2) menyelesaikan transisi legacy→FK yang sudah dimulai migration 018–024, (3) menghapus object yang terbukti mati.

### C.1 Klasifikasi

**1. DIPERTAHANKAN (inti):** `anggota`, `dana_kematian`, `dana_sosial`, `pembayaran_sumbangan`, `arus_kas`, `laporan_periode`, `laporan_periode_dakem`, `anggota_perubahan`, `anggota_mutasi`, `anggota_kematian`, `anggota_kepengurusan`, `anggota_rekening`, `pengajuan_mutasi_cabang`, `pengakhiran_keanggotaan`, `audit_log`, `audit_table_config`, `riwayat_proses_dakem`, `dana_kematian_config(+history)`, seluruh `master_*`, `provinces/regencies/districts/villages`, `nik_master/nik_kepemilikan`, `notifications`, `notification_routing`, `chat_messages`, `batch_operation_log`, seluruh tabel Prisma.

**2. DIGABUNGKAN / DIHENTIKAN PENULISANNYA (bukan drop data):**
- `audit_dana_kematian` → hentikan trigger `trg_audit_dana_kematian` (penulisan ganda); `audit_log` sudah mencatat identik + aktor + masking. **Data lama tetap utuh.**
- Flag boolean `is_*` di `dana_kematian` → **deprecate bertahap**: berhenti ditulis API (status `status_proses` sudah cukup), kolom tetap ada; drop baru dipertimbangkan setelah ≥1 siklus verifikasi.

**3. DIHAPUS (kandidat — WAJIB verifikasi DB dulu):**
- `anggota_backup_002` (0 referensi; duplikat penuh `anggota` saat 002).
- `dokumen_kematian`, `perhitungan_dana_kematian` (0 pemanggil hidup; kemungkinan 0 rows).
- 16 views tidak terpakai (drop ATAU pakai — jangan dibiarkan menggantung).
- `posisi_kepengurusan_enum` (enum yatim).
- `anggota_history` → **JANGAN dihapus sekarang** (arsip, trigger sudah dihentikan 038). Review ulang 6–12 bulan.

**4. DISEDERHANAKAN (via migration terkontrol, bertahap):**
- `dana_kematian`: pilih SATU sumber timeline (rekomendasi: pertahankan `waktu_0..7` sebagai kanonik — dipakai trigger SLA & KPI; tanggal bisnis menjadi field form yang men-derive waktu_*). Samakan `metode_penyaluran` & `metode_penyaluran_actual`. Konsolidasikan kolom penolakan.
- `nik_kepemilikan.anggota_id` VARCHAR → migrasi isi ke `heir_anggota_id`; kolom lama di-deprecate.
- `laporan_periode.dibuat_olez` → rename `dibuat_oleh` (dampak: 1 API + 1 interface).
- `anggota.status_kepesertaan` → dokumentasikan/makaskan (tumpang tindih `status_keanggotaan`).

### C.2 Gambaran struktur akhir (tanpa mengubah relasi bisnis)

```
"User" (Prisma) >─ "UserRole" >─< "UserPermission"        (NextAuth + RBAC)
anggota.user_id ── (loose link ke "User", resolve di API)

anggota ─┬─< anggota_perubahan        (approval create/edit/hapus/rekening)
         ├─< anggota_mutasi           (append-only)
         ├─< anggota_kematian         (1:1 fakta kematian)
         ├─< anggota_kepengurusan     (riwayat jabatan + workflow)
         ├─< anggota_rekening         (append-only histori rekening)
         ├─< pengajuan_mutasi_cabang  (workflow mutasi)
         ├─< pengakhiran_keanggotaan  (workflow berhenti)
         ├─< dana_kematian ─┬─< riwayat_proses_dakem  (trigger, domain history)
         │                  ├─< audit_log             (trigger, audit terpusat)
         │                  └── dana_kematian_config(+history)
         ├─< dana_sosial / pembayaran_sumbangan
         └─< arus_kas >─ laporan_periode / laporan_periode_dakem

master_cabang >─ master_witel >─ master_regional   (FK regional_id/witel_id)
master_bank, master_tarif_dana_kematian, master_kategori_bantuan
provinces > regencies > districts > villages
nik_master ─< nik_kepemilikan (FK anggota: source_anggota_id/heir_anggota_id)
audit_log + audit_table_config  (semua tabel bisnis terdaftar)
notifications + notification_routing + chat_messages + batch_operation_log
```

### C.3 Dampak per perubahan (wajib dibaca sebelum implementasi)

| Perubahan | Dampak Prisma | Dampak API/pemanggil | Migrasi data | Rollback | Validasi |
|---|---|---|---|---|---|
| Drop `anggota_backup_002` | Tidak ada (bukan model Prisma) | Tidak ada (0 referensi) | — (pastikan snapshot Supabase terbaru) | Restore dari snapshot | `SELECT count(*)` sebelum/sesudah; smoke test CRUD anggota |
| Stop trigger `trg_audit_dana_kematian` | Tidak ada | Tidak ada pembaca | Tidak ada (data lama utuh) | `CREATE TRIGGER` ulang (script tersimpan) | Verifikasi `audit_log` tetap terisi untuk update dakem berikutnya |
| Drop `dokumen_kematian`, `perhitungan_dana_kematian` | Tidak ada | Hapus referensi di dead-code file yang juga dihapus | Periksa rows dulu [VERIFIKASI DB] | Snapshot sebelum drop | Regression test dakem |
| Drop 16 views | Tidak ada | 0 referensi (terbukti grep) | — | Script CREATE ulang tersimpan di migrations | Build + smoke |
| Formalisasi `laporan_periode_dakem` di migration baru | Tidak ada | Tidak ada (API sudah jalan) | `CREATE TABLE IF NOT EXISTS` sesuai struktur aktual [VERIFIKASI DB: `\d laporan_periode_dakem`] | Additive, idempotent | API laporan-periode-dakem tetap 200 |
| Rename `dibuat_olez`→`dibuat_oleh` | Tidak ada | 1 route + 1 interface `lib/supabase.ts` | `ALTER TABLE ... RENAME COLUMN` (metadata-only, instan) | Rename balik | Test API laporan-periode |
| Deprecate flag `is_*` dakem | Tidak ada | Form modal & verification panel membaca sebagian flag → ganti ke turunan `status_proses` bertahap | Tanpa perubahan data | Feature-flag per rilis | UAT modul dakem (PC & PP) |
| `nik_kepemilikan.anggota_id`→`heir_anggota_id` | Tidak ada | API nik-kepemilikan + WariskanNikModal | `UPDATE ... SET heir_anggota_id = anggota_id::uuid WHERE ...` (validasi format dulu) | Kolom lama tidak dihapus | Pewarisan NIK end-to-end |
| Tambahan index `anggota(user_id)` | Tidak ada | Mempercepat dashboard/list non-admin | `CREATE INDEX CONCURRENTLY` | `DROP INDEX` | EXPLAIN plan sebelum/sesudah |

---

## D. CODEBASE CLEANUP (usulan refactor)

### D.1 Dead code terbukti (0 importir)

| Item | Bukti | Aksi |
|---|---|---|
| `lib/workflow/dana-kematian-workflow-service.ts` (693 baris) | grep 0 importir; memakai anon client (berbahaya bila dipakai ulang) | Hapus |
| `components/anggota/MemberFormModalTabbed.tsx` (46KB) | grep 0 importir (MemberForm dipakai pendaftaran; MemberFormModal dipakai pengelolaan-data) | Hapus |
| `components/anggota/ExpandableRow.tsx<` (direktori dengan karakter `<` — artefak shell) | Direktori kosong | Hapus |
| ±84 halaman demo Metronic: `account/*` (34), `network/*` (12), `public-profile/*` (19), `store-admin/*` (2), `store-client/*` (12), `auth/get-started|welcome-message|account-deactivated`, `dark-sidebar`, `i18n-test` | Tidak ada di `MENU_SIDEBAR` (semuanya terkommentari) | Arsipkan ke branch terpisah / hapus bertahap; jangan sentuh layout/partial yang dipakai |
| `app/(protected)/keuangan/*` (11 halaman) + `app/api/keuangan/*` | Menu Keuangan **dicomment out** — fitur nonaktif tapi kode hidup | Keputusan bisnis: aktifkan kembali ATAU arsipkan (jangan setengah) |
| `app/(protected)/surat-elektronik/*` (3 halaman) | **Tidak ada API /api/surat sama sekali** | Arsipkan (fitur belum ada backend) |
| `app/(protected)/keanggotaan/history-anggota` | Menu dicomment; API history tetap dipakai via DetailModal | Pertahankan API; halaman dihapus/diaktifkan |
| `pelayanan/dana-sosial` menu dicomment | API + halaman tetap hidup | Keputusan bisnis (sama seperti keuangan) |
| `components/examples/*` & sebagian `components/ui` demo | Metronic template | Evaluasi per komponen |

### D.2 Duplikasi & konsolidasi logic

1. **Error-handling dua gaya:** (a) `requirePermission` melempar `Error('UNAUTHORIZED'/'FORBIDDEN')` ditangkap try/catch route; (b) sebagian route memakai null-check manual (`getCurrentUser`). Konsolidasi → satu pola. HOC `withPermission`/`withAnyPermission` di `rbac-server.ts` **tidak dipakai siapa pun** — adopsi atau hapus.
2. **`lib/supabase.ts` (1.106 baris)** mencampur: anon client + ±30 interface bisnis. Pecah menjadi `lib/db/supabase-client.ts` + `lib/types/*.ts` — import type tidak boleh menarik client (menghindari anon key ter-bundel & crash saat env belum tersedia).
3. **Anon client di 25 route** (import `supabase` untuk query, bukan type) — konsolidasikan ke `getActorClient()`/`supabaseAdmin` — sekaligus menutup celah RLS/anon & memperbaiki konteks audit (aktor tercatat di `audit_log`).
4. **`use-pembayaran-sumbangan-api.ts`** meng-import `supabase` client tapi memakai `fetch` — import menyesatkan; bersihkan.
5. **Duplikasi form anggota:** `MemberForm.tsx` (39KB, pendaftaran) vs `MemberFormModalTabbed.tsx` (46KB, mati) vs `MemberFormModal.tsx` (wrapper, pengelolaan-data) → setelah Tabbed dihapus, evaluasi reuse MemberForm di modal.
6. **State machine dakem 3 file** (`dana-kematian-state-machine.ts` 1.186 baris + `dana-kematian-status.ts` + `dana-kematian-transitions.ts`) + `lib/permissions/dana-kematian.ts` — tumpang tindih label/transisi; konsolidasi konstanta status ke satu sumber.
7. **`(body as any).alasan_perubahan`** muncul 3× — jadikan field eksplisit di input type.
8. **Zod untuk validasi API** (dependency sudah ada, baru dipakai form demo) — mulai dari endpoint tulis (anggota, dakem, mutasi, pengakhiran, kepengurusan, rekening).
9. **Penamaan typo** `dibuat_olez` — bereskan bersama C.3.
10. **`hooks/` vs `lib/hooks/`** — dua folder hook; konsolidasi ke satu lokasi.

### D.3 Struktur folder yang disarankan (evolusi, bukan rewrite)

```
lib/
  db/            (supabase-client, actor, storage)
  types/         (semua interface bisnis per modul)
  server/        (service per modul — pola sekarang sudah tepat)
  workflow/      (state machine + status per modul)
  utils/         (pure functions + test)
  permissions/   (RBAC maps)
app/api/         (route handler tipis → panggil lib/server)
components/<modul>/ (komponen bisnis)
components/ui/   (design system)
```
**Jangan** menambah abstraksi repository/generic — pola service per modul yang sekarang sudah tepat dan mudah dipahami.

---

## E. PERFORMANCE FINDINGS

| # | Temuan (terbukti dari kode) | Dampak | Rekomendasi |
|---|---|---|---|
| E1 | `GET /api/dashboard/overview` mengambil **seluruh baris** `anggota` (select 7 kolom, tanpa limit), seluruh `pengajuan_mutasi_cabang`, seluruh `dana_kematian`, seluruh `pembayaran_sumbangan`, lalu agregasi di JS | O(n) transfer tiap load; polling `use-dashboard-api` 60 detik → beban tumbuh linear dengan data | Pindahkan agregasi ke DB (RPC/view yang sudah ada, atau endpoint agregat khusus); cache hasil 60s server-side |
| E2 | `select('*')` di list API utama: `anggota` (±70 kolom, termasuk NIK & norek) & `dana_kematian` (±100 kolom) × 10 baris/halaman | Payload besar; data sensitif terkirim penuh ke klien berizin tampil | Select kolom eksplisit untuk list; `*` hanya untuk detail |
| E3 | Polling: notifikasi 30 detik (2 query/tick), chat 3 detik, dashboard 60 detik × beberapa hook | Load konstan proporsional jumlah user online | Naikkan interval / event-driven (Supabase Realtime); chat hanya aktif saat panel terbuka |
| E4 | `GET /api/notifications`: query data + count terpisah; unread-count dihitung dari hasil `limit`-ed (keliru bila >limit) | Overhead + angka berpotensi salah | Satu query count `head:true` dengan filter sama |
| E5 | 6 trigger + ±15 index pada `dana_kematian` per UPDATE | Write amplification pada tabel terpanas | Kurangi index bertenaga rendah (B.3); hentikan trigger audit ganda (C.2) |
| E6 | `anggota.user_id` tanpa index — dipakai dashboard scope & filter per user [PERLU VERIFIKASI DB] | Seq scan per request non-admin | `CREATE INDEX CONCURRENTLY idx_anggota_user_id` |
| E7 | Search `or(ilike...)` multi-kolom pada `anggota` & `dana_kematian` | Seq scan ILIKE | Pastikan `pg_trgm` + GIN trigram (`idx_anggota_nama_search` sudah ada — verifikasi tipenya) [PERLU VERIFIKASI DB] |
| E8 | **N+1 nyata TIDAK ditemukan** di jalur utama — `listPengurusAktif` 3 query batched; approval route batched `.in()` | — | Jaga pola `.in()` |
| E9 | Tidak ada HTTP caching (`s-maxage`) di endpoint agregat | Tiap request hit DB | `Cache-Control` privat pendek untuk endpoint read-only agregat |
| E10 | ±84 halaman demo + `components/examples` ikut build | Build time & maintainability (App Router split per-route; dampak runtime minimal) | Cleanup D.1 |
| E11 | Memory leak: tidak ditemukan pola listener/interval tanpa cleanup di komponen bisnis utama; polling dikelola react-query | — | — |

---

## F. RISK ASSESSMENT

### P0 — Critical

| ID | Temuan | Bukti | Aksi yang direkomendasikan |
|---|---|---|---|
| SEC-1 | **`/api/setup-rbac`**: hanya cek `session`, tidak cek role/permission — user biasa dapat memicu (re)assignment permission ke seluruh role | `app/api/setup-rbac/route.ts:150-153` | Tambah `requirePermission(MANAGE_PERMISSIONS)` atau nonaktifkan route di produksi |
| SEC-2 | **RLS policy tanpa klausa `TO`** (`USING (TRUE) WITH CHECK (TRUE)`) pada `chat_messages`, `notifications`, `notification_routing` → berlaku untuk semua role termasuk **anon**; anon key = `NEXT_PUBLIC_` (masuk bundle browser) → notifikasi internal (nama, klaim dakem) dapat dibaca/ditulis/di-delete pihak luar | migrations 20260513/20260520 | Hapus policy permissive tsb (RLS enabled + tanpa policy = deny untuk anon/authenticated; service role tetap bypass) |
| SEC-3 | **25 route memakai anon client** untuk query tabel bisnis (mis. `GET /api/anggota`); kombinasi dengan fakta alur berjalan mengindikasikan **RLS 027 kemungkinan tidak aktif di produksi** → anon key berpotensi akses penuh (baca NIK/alamat/rekening) | grep 25 file + logika RLS PostgREST | **[VERIFIKASI DB]** cek `pg_tables.relrowsecurity` & `pg_policies`; migrasikan semua route ke service-role/actor client; pastikan 027 diterapkan |
| SEC-4 | Policy master data `TO authenticated FOR ALL USING(true)` (018/020/022/024) — efektif no-op keamanan di level DB (enforcement hanya di API) | file migration | Restrict ke read-only untuk authenticated; tulis hanya via service role (yang memang dipakai API) |

### P1 — High

| ID | Temuan |
|---|---|
| DB-1 | `dana_kematian` ±100 kolom, timeline ganda, flag ganda, penolakan ganda (B.2) — kompleksitas & risiko inkonsistensi |
| DB-2 | Double/triple write audit per UPDATE dakem (B.4) — `audit_dana_kematian` tidak pernah dibaca |
| DB-3 | `laporan_periode_dakem` schema drift + penomoran migration ganda (002, 003, 004, 011, 023, 027, 20260513) → proses migration manual rawan salah urut |
| DB-4 | Dead tables/views (A.2, A.3) menambah noise & memperluas permukaan audit/keamanan |
| CODE-1 | Dead code besar: workflow-service 693 baris (memakai anon client — jebakan bila dipakai ulang), MemberFormModalTabbed 46KB |
| CODE-2 | ±84 halaman demo ikut repo & build |
| CODE-3 | Validasi input manual & tidak konsisten; `any` di route penting; dua pola error handling |
| PERF-1 | Dashboard full-table aggregation + polling (E1, E3) |
| SEC-5 | `GET /api/anggota` & `[id]` mengembalikan `*` termasuk `norek_bank`, NIK — tanpa field-level policy per permission (masking hanya di audit) |

### P2 — Medium

DB-5 index redundan/hilang (B.3) • DB-6 `nik_kepemilikan.anggota_id` VARCHAR • DB-7 typo `dibuat_olez` • DB-8 `arus_kas` saldo per baris rawan race • DB-9 `status_kepesertaan` tumpang tindih • CODE-4 `lib/supabase.ts` monolit + crash tanpa env • CODE-5 dua folder hooks • CODE-6 HOC `withPermission` tak terpakai • PERF-2 `select('*')` (E2) • PERF-3 notifikasi count ganda (E4) • ARCH-1 modul setengah-hidup (keuangan/surat-elektronik/dana-sosial/halaman history) — perlu keputusan bisnis.

### P3 — Low

`update_updated_at_column` didefinisikan ulang 5× • `business_rule_documentation` vs docs/ • seed users contoh di `prisma/data/users.js` • `update_audit_updated_by` no-op • catatan business rule tersebar di komentar migration.

---

## G. IMPLEMENTATION ROADMAP (usulan urutan — menunggu persetujuan)

**Fase 0 — Verifikasi & persiapan (tanpa perubahan)**
1. Script read-only terhadap DB produksi (dengan persetujuan): status RLS per tabel, daftar policy, row-count tabel kandidat hapus, struktur aktual `laporan_periode_dakem`, eksistensi view, index `anggota(user_id)`.
2. Backup/snapshot Supabase penuh + ekspor `audit_log`.

**Fase 1 — Security quick wins (risiko rendah, dampak tinggi)**
1. Patch `POST /api/setup-rbac` (permission check) — 1 file.
2. Perbaiki policy RLS `notifications`/`chat_messages`/`notification_routing` (drop policy permissive; tidak menyentuh data).
3. Migrasi route anon-client → actor/service client (25 route, mekanis, per modul; sekaligus memperbaiki kualitas audit).
4. Pastikan status migration 027 diketahui & diterapkan/didokumentasikan.
*Rollback: git revert; tidak menyentuh data.*

**Fase 2 — DB cleanup terbukti mati (terkontrol)**
1. Drop `anggota_backup_002`, `dokumen_kematian`, `perhitungan_dana_kematian` [setelah verifikasi DB].
2. Drop 16 views tak terpakai.
3. Stop trigger `trg_audit_dana_kematian` (audit tetap jalan via 036).
4. Formalisasi migration `laporan_periode_dakem` + rapikan penomoran migration ke depan (ledger).
*Rollback: script CREATE ulang; snapshot DB.*

**Fase 3 — Codebase cleanup (pure code)**
1. Hapus dead code (D.1) — arsip halaman demo ke branch terpisah.
2. Pecah `lib/supabase.ts` → types/client; rapikan import menyesatkan.
3. Konsolidasi error-handling + mulai Zod di endpoint tulis.
*Rollback: git revert; 172 test sebagai guard.*

**Fase 4 — Performance (bertahap, terukur)**
1. Index `anggota(user_id)` (CONCURRENTLY).
2. Dashboard overview → agregasi DB/RPC + cache 60s.
3. Select kolom eksplisit di list API; sanitasi field sensitif.
4. Turunkan beban polling notifikasi.
*Rollback: per item, terisolasi.*

**Fase 5 — Simplifikasi skema dakem (paling sensitif — butuh UAT)**
1. Deprecate flag `is_*` (stop write; kolom dipertahankan).
2. Unifikasi timeline & metode penyaluran & kolom penolakan — **hanya setelah UAT PC/PP**.
3. `nik_kepemilikan` FK migration; rename `dibuat_olez`.
*Rollback: kolom tidak dihapus di fase ini; perubahan bersifat stop-write → mudah dibalik.*

**TIDAK akan disentuh (sesuai aturan):** business rule, approval flow, status workflow, hak akses/RBAC mapping, mekanisme audit history (`audit_log` + trigger 036/037, `riwayat_proses_dakem`, arsip `anggota_history`, bridging `SystemLog`), konfigurasi produksi Supabase, data existing.

---

## Lampiran: Metode Audit & Batasan
- Pembacaan penuh: `prisma/schema.prisma`, 44 file `supabase/migrations/*.sql`, `lib/supabase.ts`, `lib/rbac*.ts`, `lib/supabase-storage.ts`, `lib/supabase-actor.ts`, seluruh `lib/server/*` & `lib/workflow/*`, route API kunci (anggota, anggota/[id], dana-kematian, dashboard/overview, notifications, setup-rbac, auth-options, anggota-kepengurusan), `config/menu.config.tsx`, hooks, services.
- grep sistematis penggunaan tiap tabel/view/enum/function di `app/`, `lib/`, `scripts/`, `components/`, `hooks/`.
- `npm test` → 172/172 PASS. `git status` bersih sebelum laporan ini dibuat.
- **Batasan:** audit tidak melakukan koneksi ke database produksi (sesuai aturan). Semua kesimpulan kondisi DB diturunkan dari file migration + perilaku kode; item yang butuh konfirmasi langsung ditandai **[PERLU VERIFIKASI DB]**.








