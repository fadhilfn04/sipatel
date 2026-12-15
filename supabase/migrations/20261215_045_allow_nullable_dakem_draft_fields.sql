-- =====================================================
-- MIGRATION 045: Relax NOT NULL on Partial Draft Columns of dana_kematian (F-STG-2)
-- =====================================================
-- Latar belakang (SIPATEL_STAGING_VALIDATION_REPORT.md — F-STG-2):
--   API & UI Dana Kematian mengizinkan penyimpanan draft parsial
--   (status_proses = 'draft') sebelum seluruh informasi ahli waris /
--   tanggal meninggal / nominal lengkap. Namun definisi tabel awal
--   (002_create_dana_kematian_table.sql) menandai 4 kolom berikut NOT NULL:
--     1) tanggal_meninggal
--     2) besaran_dana_kematian
--     3) nama_ahli_waris
--     4) status_ahli_waris
--   sehingga create draft parsial gagal HTTP 500 (PostgreSQL 23502).
--
-- Solusi:
--   - Longgarkan 4 kolom tersebut menjadi nullable di level DB (idempotent).
--   - Validasi wajib keempat kolom tetap ditegakkan di API layer saat
--     pengajuan dibuat/dikirim keluar dari draft (status_proses = 'proses_pusat').
--
-- Sifat: idempotent, non-destruktif, aman untuk data existing.
-- =====================================================

DO $$
BEGIN
  IF to_regclass('public.dana_kematian') IS NOT NULL THEN
    ALTER TABLE dana_kematian
      ALTER COLUMN tanggal_meninggal DROP NOT NULL,
      ALTER COLUMN besaran_dana_kematian DROP NOT NULL,
      ALTER COLUMN nama_ahli_waris DROP NOT NULL,
      ALTER COLUMN status_ahli_waris DROP NOT NULL;
  END IF;
END $$;

COMMENT ON COLUMN dana_kematian.tanggal_meninggal IS
  'Tanggal meninggal anggota (nullable pada status draft; wajib diisi saat submit ke proses_pusat).';
COMMENT ON COLUMN dana_kematian.besaran_dana_kematian IS
  'Nominal dana kematian (nullable pada status draft; wajib diisi saat submit ke proses_pusat).';
COMMENT ON COLUMN dana_kematian.nama_ahli_waris IS
  'Nama ahli waris (nullable pada status draft; wajib diisi saat submit ke proses_pusat).';
COMMENT ON COLUMN dana_kematian.status_ahli_waris IS
  'Hubungan ahli waris (nullable pada status draft; wajib diisi saat submit ke proses_pusat).';

-- =====================================================
-- ROLLBACK (hanya bila tidak ada baris draft yang NULL pada 4 kolom tsb):
-- ALTER TABLE dana_kematian
--   ALTER COLUMN tanggal_meninggal SET NOT NULL,
--   ALTER COLUMN besaran_dana_kematian SET NOT NULL,
--   ALTER COLUMN nama_ahli_waris SET NOT NULL,
--   ALTER COLUMN status_ahli_waris SET NOT NULL;
-- =====================================================
