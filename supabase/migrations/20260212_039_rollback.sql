-- =====================================================
-- ROLLBACK untuk MIGRATION 039 (RLS Hardening)
-- Menjalankan file ini mengembalikan kondisi pra-039.
-- =====================================================

-- 1. Disable RLS (30 tabel yang diaktifkan oleh 039 —
--    18 tabel lain SUDAH aktif sebelum 039 dan tidak diubah).
ALTER TABLE "User" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "UserRole" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "UserPermission" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "UserRolePermission" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "Account" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "Session" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "VerificationToken" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "SystemLog" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "SystemSetting" DISABLE ROW LEVEL SECURITY;
ALTER TABLE anggota DISABLE ROW LEVEL SECURITY;
ALTER TABLE anggota_history DISABLE ROW LEVEL SECURITY;
ALTER TABLE anggota_mutasi DISABLE ROW LEVEL SECURITY;
ALTER TABLE anggota_perubahan DISABLE ROW LEVEL SECURITY;
ALTER TABLE anggota_rekening DISABLE ROW LEVEL SECURITY;
ALTER TABLE dana_kematian DISABLE ROW LEVEL SECURITY;
ALTER TABLE dana_kematian_config DISABLE ROW LEVEL SECURITY;
ALTER TABLE dana_kematian_config_history DISABLE ROW LEVEL SECURITY;
ALTER TABLE dana_kematian_status_log DISABLE ROW LEVEL SECURITY;
ALTER TABLE dana_sosial DISABLE ROW LEVEL SECURITY;
ALTER TABLE pembayaran_sumbangan DISABLE ROW LEVEL SECURITY;
ALTER TABLE arus_kas DISABLE ROW LEVEL SECURITY;
ALTER TABLE laporan_periode DISABLE ROW LEVEL SECURITY;
ALTER TABLE laporan_periode_dakem DISABLE ROW LEVEL SECURITY;
ALTER TABLE nik_master DISABLE ROW LEVEL SECURITY;
ALTER TABLE nik_kepemilikan DISABLE ROW LEVEL SECURITY;
ALTER TABLE master_cabang DISABLE ROW LEVEL SECURITY;
ALTER TABLE riwayat_proses_dakem DISABLE ROW LEVEL SECURITY;
ALTER TABLE audit_dana_kematian DISABLE ROW LEVEL SECURITY;
ALTER TABLE dokumen_kematian DISABLE ROW LEVEL SECURITY;
ALTER TABLE perhitungan_dana_kematian DISABLE ROW LEVEL SECURITY;

-- 2. Re-CREATE policy yang dihapus (definisi dari Fase 0).
CREATE POLICY "service role full access" ON notifications
  FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY "service role full access" ON chat_messages
  FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY "service role full access" ON notification_routing
  FOR ALL TO public USING (true) WITH CHECK (true);

CREATE POLICY "Allow public read access on master_bank" ON master_bank
  FOR SELECT TO public USING (is_active = true);
CREATE POLICY "Allow authenticated to view all master_bank" ON master_bank
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow system managers to manage master_bank" ON master_bank
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow public read access on master_kategori_bantuan" ON master_kategori_bantuan
  FOR SELECT TO public USING (is_active = true);
CREATE POLICY "Allow authenticated to view all master_kategori_bantuan" ON master_kategori_bantuan
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow keanggotaan managers to modify master_kategori_bantuan" ON master_kategori_bantuan
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow public read access on master_regional" ON master_regional
  FOR SELECT TO public USING (is_active = true);
CREATE POLICY "Allow authenticated to view all master_regional" ON master_regional
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow system managers to modify master_regional" ON master_regional
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow public read access on master_tarif_dana_kematian" ON master_tarif_dana_kematian
  FOR SELECT TO public USING (is_active = true);
CREATE POLICY "Allow authenticated to view all master_tarif" ON master_tarif_dana_kematian
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow dana kematian managers to modify master_tarif" ON master_tarif_dana_kematian
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow public read access on master_witel" ON master_witel
  FOR SELECT TO public USING (is_active = true);
CREATE POLICY "Allow authenticated to view all master_witel" ON master_witel
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow system managers to modify master_witel" ON master_witel
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- dana_kematian_status_log (definisi dari X1/X3 Fase 0).
CREATE POLICY "Admins can view all status logs" ON dana_kematian_status_log
  FOR SELECT TO public USING (
    EXISTS (SELECT 1 FROM "User"
      WHERE "User".id = (auth.uid())::text
        AND "User"."roleId" IN (SELECT "UserRole".id FROM "UserRole"
          WHERE "UserRole".slug = ANY (ARRAY['admin','super_admin','ketua_i','ketua_ii'])))
  );
CREATE POLICY "Users can view status logs" ON dana_kematian_status_log
  FOR SELECT TO public USING (auth.uid() IS NOT NULL);

CREATE POLICY "Allow authenticated users to manage provinces" ON provinces
  FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow authenticated users to manage regencies" ON regencies
  FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow authenticated users to manage districts" ON districts
  FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow authenticated users to manage villages" ON villages
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 3. Verifikasi rollback: npx tsx scripts/verify-security-postfix.ts
--    (harus kembali HTTP 200 — kondisi lama; exit code 0).
