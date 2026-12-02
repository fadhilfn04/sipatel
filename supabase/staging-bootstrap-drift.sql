-- =====================================================
-- SIPATEL — STAGING BOOTSTRAP: DRIFT FORMALIZATION
-- =====================================================
-- Objek yang ADA di production tetapi dibuat MANUAL (tanpa file migration).
-- Untuk staging, objek yang DIPERLUKAN aplikasi diformalkan di sini agar
-- perilaku staging = production. Yang tidak dipakai aplikasi TIDAK disalin
-- (lihat catatan di bawah) agar tidak menebak implementasi.
--
-- PRASYARAT: jalankan setelah staging-bootstrap-baseline.sql.
-- SAFETY: hanya untuk project staging.
-- =====================================================

-- -----------------------------------------------------
-- 1. Kolom `dana_kematian` yang ada di production (manual).
--    `susunan_keluarga` DIPAKAI aplikasi (PUT /api/dana-kematian/[id]).
--    7 kolom lain tidak dipakai kode, disalin demi paritas skema (nullable).
-- -----------------------------------------------------
ALTER TABLE dana_kematian
  ADD COLUMN IF NOT EXISTS susunan_keluarga TEXT,
  ADD COLUMN IF NOT EXISTS posisi_proses VARCHAR(50),
  ADD COLUMN IF NOT EXISTS tanggal_lapor DATE,
  ADD COLUMN IF NOT EXISTS tanggal_lengkap DATE,
  ADD COLUMN IF NOT EXISTS tanggal_verifikasi DATE,
  ADD COLUMN IF NOT EXISTS tanggal_pembayaran DATE,
  ADD COLUMN IF NOT EXISTS tanggal_transfer DATE,
  ADD COLUMN IF NOT EXISTS tanggal_diterima DATE;

-- -----------------------------------------------------
-- 2. Tabel `laporan_periode_dakem` (DIPAKAI API laporan-periode-dakem).
--    Struktur mengikuti production (Fase 0 G6A).
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS laporan_periode_dakem (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  periode TEXT NOT NULL,
  periode_label TEXT NOT NULL,
  cabang TEXT NOT NULL,
  file_laporan TEXT,
  catatan TEXT,
  jumlah_klaim INTEGER,
  total_dana BIGINT,
  created_by TEXT,
  created_at TIMESTAMPTZ DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_laporan_periode_dakem_periode
  ON laporan_periode_dakem(periode);
CREATE INDEX IF NOT EXISTS idx_laporan_periode_dakem_cabang
  ON laporan_periode_dakem(cabang);

-- -----------------------------------------------------
-- 3. Tabel `dana_kematian_status_log` (paritas; tidak dipakai aplikasi).
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS dana_kematian_status_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dana_kematian_id UUID NOT NULL REFERENCES dana_kematian(id) ON DELETE CASCADE,
  status_from VARCHAR(50),
  status_to VARCHAR(50) NOT NULL,
  actor_id TEXT,
  actor_role VARCHAR(50),
  actor_name VARCHAR(255),
  tanggal_lapor DATE,
  tanggal_lengkap DATE,
  tanggal_verifikasi DATE,
  tanggal_pembayaran DATE,
  tanggal_transfer DATE,
  tanggal_diterima DATE,
  durasi_hari INTEGER,
  durasi_total_hari INTEGER,
  catatan TEXT,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT timezone('utc', now())
);

-- -----------------------------------------------------
-- 4. Trigger W2 (business rule disepakati):
--    status anggota menjadi 'meninggal' saat klaim Dakem berubah ke 'selesai'.
--    Definisi disalin verbatim dari production (Fase 0 X4).
-- -----------------------------------------------------
CREATE OR REPLACE FUNCTION auto_update_member_status_on_claim_complete()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
    -- Only trigger when status changes to 'selesai'
    IF NEW.status_proses = 'selesai' AND OLD.status_proses != 'selesai' THEN
        -- Update the member's status to 'meninggal'
        UPDATE anggota
        SET
            status_anggota = 'meninggal',
            updated_at = NOW()
        WHERE id = NEW.anggota_id
            AND status_anggota != 'meninggal';
    END IF;

    RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_auto_update_member_status ON dana_kematian;
CREATE TRIGGER trg_auto_update_member_status
  AFTER UPDATE OF status_proses ON dana_kematian
  FOR EACH ROW
  EXECUTE FUNCTION auto_update_member_status_on_claim_complete();

-- =====================================================
-- TIDAK disalin ke staging (objek manual production yang TIDAK dipakai
-- aplikasi dan/atau tidak lengkap definisinya — hindari menebak):
--   - fungsi log_dana_kematian_status_change + trigger-nya
--     (AFTER trigger; hanya menulis dana_kematian_status_log)
--   - fungsi get_claim_start_date, calculate_duration_days,
--     get_dana_kematian_duration, get_dana_kematian_sla_status
--   - fungsi transfer_nik (tidak dipakai + bug enum 'nonaktif')
--   - fungsi update_dana_kematian_updated_at (duplikat tak terpakai)
-- Tidak ada modul S1–S12 yang bergantung pada objek tersebut.
-- =====================================================
