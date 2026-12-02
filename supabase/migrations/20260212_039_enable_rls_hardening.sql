-- =====================================================
-- MIGRATION 039 (DRAFT — MENUNGGU PERSETUJUAN, JANGAN DIEKSEKUSI):
-- RLS Hardening — Zero-Trust Access (Fase 1 S3)
-- =====================================================
-- Tujuan: menutup akses CRUD anon/authenticated ke seluruh 48 tabel
-- (SEC-3: anon key memiliki GRANT penuh + RLS tidak aktif pada 25 tabel).
--
-- Desain (matriks lengkap: SIPATEL_PHASE1_SECURITY_HARDENING_PLAN.md §B):
--   - Semua akses data aplikasi kini lewat Next.js API (service-role,
--     bypassrls) — 25 route anon sudah dimigrasi (S1 selesai).
--   - Prisma/NextAuth memakai role `postgres` (bypassrls) — tidak terganggu.
--   - Tabel wilayah: KEEP 1 policy public SELECT (data referensi publik).
--   - Tabel lain: RLS ON tanpa policy → deny-by-default utk anon/auth.
--
-- Prasyarat eksekusi (WAJIB diverifikasi sebelum menjalankan):
--   [x] S1 selesai: 25 route anon dimigrasi ke service client (git log).
--   [x] TSC 0 error + 172/172 test PASS.
--   [ ] Smoke test API di staging: login, anggota CRUD, dakem PC→PP→selesai,
--       mutasi/pengakhiran/kepengurusan/rekening, audit-trail, notifikasi,
--       upload+preview dokumen (endpoint /api/files).
--   [ ] Verifikasi: tidak ada komponen frontend yang query Supabase
--       langsung dengan anon key (grep NEXT_PUBLIC_SUPABASE_ANON_KEY).
--
-- Sifat: idempotent, reversibel penuh (rollback di file 039_rollback).
-- =====================================================

-- =====================================================
-- 1. AKTIFKAN RLS (30 tabel yang belum aktif)
-- CATATAN: business_rule_documentation TIDAK ADA di production
-- (Fase 0 G5: null) — TIDAK dimasukkan di sini.
-- batch_operation_log juga TIDAK ada — RLS diaktifkan di 039b.
-- =====================================================

ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "UserRole" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "UserPermission" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "UserRolePermission" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Account" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Session" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "VerificationToken" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SystemLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SystemSetting" ENABLE ROW LEVEL SECURITY;
ALTER TABLE anggota ENABLE ROW LEVEL SECURITY;
ALTER TABLE anggota_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE anggota_mutasi ENABLE ROW LEVEL SECURITY;
ALTER TABLE anggota_perubahan ENABLE ROW LEVEL SECURITY;
ALTER TABLE anggota_rekening ENABLE ROW LEVEL SECURITY;
ALTER TABLE dana_kematian ENABLE ROW LEVEL SECURITY;
ALTER TABLE dana_kematian_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE dana_kematian_config_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE dana_kematian_status_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE dana_sosial ENABLE ROW LEVEL SECURITY;
ALTER TABLE pembayaran_sumbangan ENABLE ROW LEVEL SECURITY;
ALTER TABLE arus_kas ENABLE ROW LEVEL SECURITY;
ALTER TABLE laporan_periode ENABLE ROW LEVEL SECURITY;
ALTER TABLE laporan_periode_dakem ENABLE ROW LEVEL SECURITY;
ALTER TABLE nik_master ENABLE ROW LEVEL SECURITY;
ALTER TABLE nik_kepemilikan ENABLE ROW LEVEL SECURITY;
ALTER TABLE master_cabang ENABLE ROW LEVEL SECURITY;
ALTER TABLE riwayat_proses_dakem ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_dana_kematian ENABLE ROW LEVEL SECURITY;
ALTER TABLE dokumen_kematian ENABLE ROW LEVEL SECURITY;
ALTER TABLE perhitungan_dana_kematian ENABLE ROW LEVEL SECURITY;


-- =====================================================
-- 2. HAPUS POLICY PERMISSIVE / NO-OP (24 policy)
-- =====================================================

-- 2a. Tiga policy "service role full access" tanpa TO (roles=public →
--     berlaku untuk SEMUA role termasuk anon) — menutup akses publik
--     ke notifications/chat/notification_routing.
DROP POLICY IF EXISTS "service role full access" ON notifications;
DROP POLICY IF EXISTS "service role full access" ON chat_messages;
DROP POLICY IF EXISTS "service role full access" ON notification_routing;

-- 2b. Lima master × 3 policy (public read + authenticated view + managers ALL)
--     — public read membocorkan besaran dana kematian (master_tarif);
--       authenticated FOR ALL USING(true) = no-op keamanan.
DROP POLICY IF EXISTS "Allow public read access on master_bank" ON master_bank;
DROP POLICY IF EXISTS "Allow authenticated to view all master_bank" ON master_bank;
DROP POLICY IF EXISTS "Allow system managers to manage master_bank" ON master_bank;

DROP POLICY IF EXISTS "Allow public read access on master_kategori_bantuan" ON master_kategori_bantuan;
DROP POLICY IF EXISTS "Allow authenticated to view all master_kategori_bantuan" ON master_kategori_bantuan;
DROP POLICY IF EXISTS "Allow keanggotaan managers to modify master_kategori_bantuan" ON master_kategori_bantuan;

DROP POLICY IF EXISTS "Allow public read access on master_regional" ON master_regional;
DROP POLICY IF EXISTS "Allow authenticated to view all master_regional" ON master_regional;
DROP POLICY IF EXISTS "Allow system managers to modify master_regional" ON master_regional;

DROP POLICY IF EXISTS "Allow public read access on master_tarif_dana_kematian" ON master_tarif_dana_kematian;
DROP POLICY IF EXISTS "Allow authenticated to view all master_tarif" ON master_tarif_dana_kematian;
DROP POLICY IF EXISTS "Allow dana kematian managers to modify master_tarif" ON master_tarif_dana_kematian;

DROP POLICY IF EXISTS "Allow public read access on master_witel" ON master_witel;
DROP POLICY IF EXISTS "Allow authenticated to view all master_witel" ON master_witel;
DROP POLICY IF EXISTS "Allow system managers to modify master_witel" ON master_witel;

-- 2c. Dua policy auth.uid() pada dana_kematian_status_log (inert — tidak
--     ada user Supabase Auth; auth.uid() selalu NULL).
DROP POLICY IF EXISTS "Admins can view all status logs" ON dana_kematian_status_log;
DROP POLICY IF EXISTS "Users can view status logs" ON dana_kematian_status_log;

-- 2d. Empat policy "Allow authenticated users to manage ..." pada wilayah
--     — menutup mutasi wilayah oleh role non-service.
DROP POLICY IF EXISTS "Allow authenticated users to manage provinces" ON provinces;
DROP POLICY IF EXISTS "Allow authenticated users to manage regencies" ON regencies;
DROP POLICY IF EXISTS "Allow authenticated users to manage districts" ON districts;
DROP POLICY IF EXISTS "Allow authenticated users to manage villages" ON villages;

-- =====================================================
-- 3. RETAIN: policy public read wilayah (4 — by design)
-- =====================================================
-- provinces/regencies/districts/villages: "Allow public read access on ..."
-- tetap dipertahankan (data referensi publik; runtime memakai API eksternal).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'provinces' AND policyname = 'Allow public read access on provinces') THEN
    CREATE POLICY "Allow public read access on provinces" ON provinces FOR SELECT TO public USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'regencies' AND policyname = 'Allow public read access on regencies') THEN
    CREATE POLICY "Allow public read access on regencies" ON regencies FOR SELECT TO public USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'districts' AND policyname = 'Allow public read access on districts') THEN
    CREATE POLICY "Allow public read access on districts" ON districts FOR SELECT TO public USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'villages' AND policyname = 'Allow public read access on villages') THEN
    CREATE POLICY "Allow public read access on villages" ON villages FOR SELECT TO public USING (true);
  END IF;
END $$;

-- =====================================================
-- ROLLBACK: jalankan file 20260212_039_rollback.sql
-- =====================================================

