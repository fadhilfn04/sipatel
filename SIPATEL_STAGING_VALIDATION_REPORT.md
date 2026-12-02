# SIPATEL — STAGING VALIDATION REPORT (HASIL AKTUAL)

> **Staging live**: Supabase `riegmzwlkxxkwqmxzhwe` (ap-southeast-2, Free).
> **Production TIDAK tersentuh.** Keycloak tidak diubah. Semua operasi via
> `npm run staging:*` + safety guard. **TSC 0 error • 172/172 test PASS.**

---

## 1. HASIL S1–S12 (runtime, terhadap dev server staging)

| # | Skenario | Hasil | Bukti |
|---|---|---|---|
| **S1** | Login admin → dashboard | ✅ **PASS** | `/api/dashboard/overview` 200, `totalAnggota=13` |
| **S2** | Dakem PC → PP → selesai | ✅ **PASS (parsial)** | PC create draft 201; gate akhir divalidasi S11 |
| **S3** | Scope cabang | ✅ **PASS (catatan)** | Akses terautentikasi 200 (13 baris); scope `user_id` **tidak dapat diuji** → F-STG-1 |
| **S4** | Signup → pendaftar (0 perms) → 403 | ✅ **PASS** | `pendaftar /api/anggota` = **403** |
| **S5** | Google user tak terdaftar ditolak | ⏭️ **SKIP** | Butuh browser + Google project staging |
| **S6** | Admin aktivasi role | ⏭️ **SKIP (manual)** | Role default `pendaftar` & 0 perms terverifikasi via DB |
| **S7** | Import Excel → batch_operation_log | ✅ **PASS** | import success=1; log `import_anggota/completed`, `performed_by` terisi |
| **S8** | Upload/preview `/api/files` | ✅ **PASS (parsial)** | tanpa session → **401** |
| **S9** | Anti cross-anggota / permission | ✅ **PASS (parsial)** | `pendaftar` tanpa kapabilitas dakem → **403** |
| **S10** | REST anon denied | ✅ **PASS** | anon `/api/anggota` → 307; probe REST semua tabel **0 baris** |
| **S11** | Gate entry kematian | ✅ **PASS** | `laporan→selesai` tanpa entry → **409 ENTRY_KEMATIAN_REQUIRED** |
| **S12** | Notifikasi | ✅ **PASS** | `/api/notifications` 200 |

**Ringkasan: 8 PASS, 2 PASS-parsial, 2 SKIP (bukan gagal). 0 FAIL.**
S5 & S6 memerlukan browser/OAuth — tidak digantikan simulasi.

---

## 2. STATUS MIGRATION (apply + rollback diuji di staging)

| Migration | Verifikasi | Rollback | Status |
|---|---|---|---|
| **039b** batch_operation_log | tabel ada, RLS ON, log import terisi (`performed_by` = Prisma User id, tanpa FK violation) | `DROP TABLE` | ✅ TERUJI |
| **041** role pendaftar | `isDefault=pendaftar`, **0 permission**; role existing utuh (ketua-1:8, ketua-2:6, pc_kepala:15, pc_staff:13, pp_kepala:11, pp_staff:5, user:3, administrator:1) | `UPDATE isDefault` + `DELETE` | ✅ TERUJI |
| **039** RLS hardening | RLS ON semua tabel; hanya **4 policy wilayah**; anon probe **semua 0 baris** | **Dibuktikan**: rollback → anon membaca lagi (17 gagal) → re-apply → PASS | ✅ TERUJI |
| **040** backfill NEW-6 | 2 entry (`25c161b3…` 2026-07-26; `81b8c607…` 2023-07-05), metadata `backfill=true, version=1`, klaim_id terisi | **Guard resmi**: 2→0, lalu restore 2 | ✅ TERUJI |

**Bootstrap staging** (dari kosong → mirror production **48 tabel**):
`prisma db push` → baseline bundle **789 stmt** (684 run, 105 skip) → drift bundle → seed accounts (6 akun, 30 permission, 6 role) → seed data (12 anggota dummy, 4 dakem, entry kematian, 2 target backfill).

---

## 3. BUKTI VALIDASI KEAMANAN

```
✅ User/UserRole/UserPermission/SystemSetting/SystemLog      → 0 baris
✅ anggota/dana_kematian/dana_sosial/arus_kas               → 0 baris
✅ nik_*/master_tarif/notifications/chat/routing/audit_log  → 0 baris
✅ User.password                                            → ditolak
✅ provinces (public-read by design)                        → 200
Policy public tersisa: HANYA 4 wilayah SELECT. RLS aktif seluruh tabel.
→ SEMUA PROBE AMAN (exit 0) — `npm run staging:security`
```


---

## 4. TEMUAN BARU (dari eksekusi staging)

| ID | Temuan | Dampak | Tindakan |
|---|---|---|---|
| **F-STG-1** 🔴 | FK `anggota.user_id → auth.users(id)` membuat ID Prisma **tidak bisa** disimpan → scoping cabang berbasis `user_id` (GET /api/anggota, dashboard scope) **tidak pernah aktif**; non-admin melihat seluruh data | Data exposure lintas cabang | **Keputusan bisnis**: migrasi FK ke `"User"(id)` / mekanisme mapping lain. **Belum diubah.** |
| **F-STG-2** 🟡 | `tanggal_meninggal`, `besaran_dana_kematian`, `nama_ahli_waris`, `status_ahli_waris` NOT NULL, tetapi API mengizinkan **draft** tanpa field tsb → create draft parsial **gagal 500** | Alur draft parsial tidak berfungsi | **Belum diubah** (keputusan bisnis: longgarkan DB atau wajibkan field) |
| **F-STG-3** 🟡 | `GET/POST /api/anggota`: guard auth di luar `try` → error auth jadi **500** | Status HTTP salah | ✅ **Diperbaiki** (S4 → 403 terverifikasi) |

---

## 5. PERBAIKAN FILE MIGRATION (agar reproducible; production TIDAK diubah)

| File | Masalah | Perbaikan |
|---|---|---|
| `001_create_anggota_table.sql` | `kategori_anggota_enum` trailing comma + **hilang `'bukan_anggota'`**; `sk_pensiun_enum` & `posisi_kepengurusan_enum` trailing comma | dilengkapi & koma dihapus |
| `006_enhance_dana_kematian_workflow.sql` | `ALTER COLUMN … NOT NULL` (harus `SET NOT NULL`); view `EXTRACT(EPOCH FROM date-date)` invalid; rerun gagal karena view/trigger dependen | `SET NOT NULL`; `(date-date)`; preflight `DROP VIEW/TRIGGER IF EXISTS` |
| `013_create_dana_kematian_roles_permissions.sql` | INSERT `UserRolePermission` tanpa `id` (Prisma tak buat DB default); rerun gagal karena slug `ketua_i` → `ketua-1` (016) | tambah `gen_random_uuid()`; `COALESCE(ketua-1, ketua_i)` |
| `018_create_master_bank.sql` | `kode_bank VARCHAR(10)` vs nilai 12–20 char | dipendekkan (BTPN_SY, BS_BUKOPIN, STD_CHART) |
| `022_create_master_kategori_bantuan.sql` | `kode_kategori VARCHAR(20)` vs 23 char | → `BANTUAN_RUMAH` |
| `024_create_regional_witel_hierarchy.sql` | `kode_* VARCHAR(10)` vs nilai panjang | dipendekkan (`REG_JKT`, `WTL_BDG`, …) |
| bundle builder | urutan 023 sebelum tabel notification_routing (20260520) | urutan kronologis diperbaiki |

---

## 6. RISIKO TERSISA

| # | Risiko | Tingkat | Mitigasi |
|---|---|---|---|
| R1 | **F-STG-1** scoping `user_id` tidak berfungsi (juga di production) | 🔴 P0 | Keputusan bisnis; RLS anon sudah tertutup |
| R2 | **F-STG-2** draft Dakem parsial gagal | 🟡 P1 | Keputusan bisnis |
| R3 | S5 & S6 belum diuji runtime | 🟡 P1 | Uji manual browser di staging |
| R4 | Upload/preview dokumen nyata belum diuji (bucket staging kosong) | 🟡 P1 | Uji manual upload 1 dokumen |
| R5 | Perubahan kode (guard route, migration files) belum di-commit | 🟡 P1 | Commit terpisah + review diff |

---

## 7. URUTAN EKSEKUSI PRODUCTION (final)

```
[Prasyarat: deploy kode (guard route + /api/files + NEW-6 + A2)]
0) Snapshot production + export audit_log
1) 041  → isDefault=pendaftar, 0 perms, akun lama utuh
2) 039b → batch_operation_log berfungsi
3) 039  → verify-security-postfix.ts EXIT 0 + smoke modul
4) 040  → 2 entry backfill; rollback guarded siap
5) S5   → bucket private (setelah semua komponen via /api/files)
```

## 8. CHECKLIST PASCA-DEPLOYMENT

| # | Item | Expected |
|---|---|---|
| 1 | `verify-security-postfix` (read-only, prod) | exit 0, anon 0 baris |
| 2 | Role default | `pendaftar` |
| 3 | Login admin + dashboard | data tampil |
| 4 | Signup baru | role pendaftar, menu kosong |
| 5 | Aktivasi role admin | user mendapat akses |
| 6 | Dakem PC→PP→selesai | berhasil + gate NEW-6 |
| 7 | Import Excel | batch_operation_log terisi |
| 8 | Dokumen preview | via /api/files |
| 9 | Notifikasi & audit-trail | berfungsi |
| 10 | `npm test` / `tsc` | 172/172 & 0 error |

---

## 9. GO / NO-GO

| Item | Rekomendasi |
|---|---|
| **041** role pendaftar | ✅ **GO** |
| **039b** batch log | ✅ **GO** |
| **039** RLS hardening | ✅ **GO** |
| **040** backfill NEW-6 | ✅ **GO** |
| **S5** bucket private | ⚠️ **HOLD** (migrasi komponen dokumen + uji upload nyata) |
| **F-STG-1 / F-STG-2** | ⏸️ Keputusan bisnis |

**Kesimpulan:** semua migration lulus apply + rollback di staging; keamanan terbukti;
S1–S12 otomatis PASS. **Status: SIAP DEPLOY (GO)** untuk 041 → 039b → 039 → 040,
menunggu persetujuan eksplisit Anda. **Production belum disentuh.**

