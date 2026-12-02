-- =====================================================
-- SIPATEL — STAGING BOOTSTRAP BASELINE (mirror skema production)
-- =====================================================
-- GENERATED oleh scripts/staging/build-bootstrap-bundle.mjs — jangan edit manual.
--
-- PRASYARAT (WAJIB berurutan):
--   1) npm run staging:verify          (guard env, tanpa DB)
--   2) npm run staging:db:empty-check  (harus 0 tabel)
--   3) npm run staging:prisma:push     (tabel Prisma — WAJIB sebelum file ini,
--      karena migration 013 memakai tabel "UserRole"/"UserPermission")
--   4) Jalankan file INI: npm run staging:sql -- supabase/staging-bootstrap-baseline.sql
--   5) Lanjut migration testing: 039b → 041 → 039 → 040
--
-- ISI: 43 file migration yang TERAPKAN di production (Fase 0).
-- TIDAK termasuk (memang tidak diterapkan di production):
--   002_merge_status_to_category, 019_link_dakem_cabang,
--   023_clarify_anggota_status_fields, 025_create_batch_operation_log,
--   027_enable_rls_all_tables
--
-- SAFETY: jalankan HANYA di project staging (ref riegmzwlkxxkwqmxzhwe).
-- =====================================================

-- =====================================================
-- PREFLIGHT: drop view dependen agar script dapat di-RERUN
-- (no-op pada database bersih; view dibuat ulang oleh migration-nya).
-- =====================================================
DROP VIEW IF EXISTS v_dana_kematian_summary CASCADE;
DROP VIEW IF EXISTS v_dana_kematian_processing_time CASCADE;
DROP VIEW IF EXISTS v_dana_kematian_kelengkapan_dokumen CASCADE;
DROP VIEW IF EXISTS v_dakem_timeline CASCADE;
DROP VIEW IF EXISTS v_dakem_performance CASCADE;
DROP VIEW IF EXISTS v_dakem_reconciliation CASCADE;
DROP VIEW IF EXISTS dana_kematian_with_cabang CASCADE;

-- Trigger dependen pada kolom yang di-ALTER (dibuat ulang oleh migration-nya).
DROP TRIGGER IF EXISTS trg_log_status_change ON dana_kematian;
DROP TRIGGER IF EXISTS trg_audit_dana_kematian ON dana_kematian;
DROP TRIGGER IF EXISTS trg_update_dakem_updated_at ON dana_kematian;
DROP TRIGGER IF EXISTS trg_calculate_processing_days ON dana_kematian;
DROP TRIGGER IF EXISTS trg_validate_timeline_sequence ON dana_kematian;
DROP TRIGGER IF EXISTS trg_update_komunikasi_terakhir ON dana_kematian;
DROP TRIGGER IF EXISTS trg_auto_update_member_status ON dana_kematian;



-- =====================================================
-- FILE: 001_create_anggota_table.sql
-- =====================================================

-- Migration: Create anggota (members) table
-- Stores all pensioners union member information

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

--------------------------------------------------
-- ENUM TYPES
--------------------------------------------------

CREATE TYPE kategori_anggota_enum AS ENUM (
    'biasa',
    'luar_biasa',
    'kehormatan',
    'bukan_anggota'
);

CREATE TYPE status_anggota_enum AS ENUM (
    'pegawai',
    'istri',
    'suami',
    'anak',
    'meninggal'
);

CREATE TYPE status_mps_enum AS ENUM (
    'mps',
    'non_mps'
);

CREATE TYPE status_iuran_enum AS ENUM (
    'iuran',
    'tidak_iuran'
);

CREATE TYPE jenis_kelamin_enum AS ENUM (
    'laki_laki',
    'perempuan'
);

CREATE TYPE status_perkawinan_enum AS ENUM (
    'belum_kawin',
    'kawin',
    'cerai_hidup',
    'cerai_mati'
);

CREATE TYPE posisi_kepengurusan_enum AS ENUM (
    'anggota',
    'pengurus'
);

CREATE TYPE sk_pensiun_enum AS ENUM (
    'ada',
    'tidak_ada'
);

CREATE TYPE agama_enum AS ENUM (
    'islam',
    'kristen',
    'katolik',
    'hindu',
    'buddha',
    'konghucu'
);

CREATE TYPE golongan_darah_enum AS ENUM (
    'A',
    'B',
    'AB',
    'O'
);

-- =========================================================
-- TABLE
-- =========================================================

CREATE TABLE anggota (

    -- Primary key
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- Supabase user relation
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,

    ---------------------------------------------------------
    -- IDENTITAS
    ---------------------------------------------------------

    nik VARCHAR(20) UNIQUE NOT NULL,
    nama_anggota VARCHAR(255) NOT NULL,

    ---------------------------------------------------------
    -- STATUS KEANGGOTAAN
    ---------------------------------------------------------

    kategori_anggota kategori_anggota_enum NOT NULL,
    status_anggota status_anggota_enum NOT NULL,
    status_mps status_mps_enum NOT NULL,
    status_iuran status_iuran_enum NOT NULL,
    status_kepesertaan VARCHAR(50),

    ---------------------------------------------------------
    -- ORGANISASI
    ---------------------------------------------------------

    nama_cabang VARCHAR(120) NOT NULL,
    posisi_kepengurusan VARCHAR(120) DEFAULT 'Anggota',

    cabang_kelas VARCHAR(10),
    cabang_area_regional VARCHAR(50),
    cabang_area_witel VARCHAR(50),

    ---------------------------------------------------------
    -- HUBUNGAN KELUARGA
    ---------------------------------------------------------

    pasutri VARCHAR(100),
    status_perkawinan status_perkawinan_enum,

    ---------------------------------------------------------
    -- DATA PENSIUN
    ---------------------------------------------------------

    sk_pensiun sk_pensiun_enum,
    nomor_sk_pensiun VARCHAR(120),

    ---------------------------------------------------------
    -- ALAMAT
    ---------------------------------------------------------

    alamat TEXT,
    rt VARCHAR(5),
    rw VARCHAR(5),
    kelurahan VARCHAR(100),
    kecamatan VARCHAR(100),
    kota VARCHAR(100),
    provinsi VARCHAR(100),
    kode_pos VARCHAR(10),

    ---------------------------------------------------------
    -- KONTAK
    ---------------------------------------------------------

    nomor_handphone VARCHAR(20),
    nomor_telepon VARCHAR(20),
    email VARCHAR(255),

    sosial_media VARCHAR(100),

    ---------------------------------------------------------
    -- IDENTITAS RESMI
    ---------------------------------------------------------

    e_ktp VARCHAR(30),
    kartu_keluarga VARCHAR(30),
    npwp VARCHAR(30),

    ---------------------------------------------------------
    -- DATA PRIBADI
    ---------------------------------------------------------

    tempat_lahir VARCHAR(100),
    tanggal_lahir DATE,

    jenis_kelamin jenis_kelamin_enum,
    agama agama_enum,
    golongan_darah golongan_darah_enum,

    ---------------------------------------------------------
    -- DATA IURAN
    ---------------------------------------------------------

    besaran_iuran NUMERIC(12,2),
    form_kesediaan_iuran BOOLEAN,

    ---------------------------------------------------------
    -- BANK
    ---------------------------------------------------------

    nama_bank VARCHAR(100),
    norek_bank VARCHAR(50),

    ---------------------------------------------------------
    -- DATA BANTUAN SOSIAL
    ---------------------------------------------------------

    kategori_bantuan VARCHAR(100),
    tanggal_terima_bantuan DATE,
    gambar_kondisi_tempat_tinggal TEXT,

    ---------------------------------------------------------
    -- MUTASI
    ---------------------------------------------------------

    alasan_mutasi VARCHAR(255),
    tanggal_mutasi DATE,
    cabang_pengajuan_mutasi VARCHAR(100),
    pusat_pengesahan_mutasi VARCHAR(100),

    ---------------------------------------------------------
    -- BPJS
    ---------------------------------------------------------

    status_bpjs BOOLEAN,
    bpjs_kelas VARCHAR(10),
    bpjs_insentif BOOLEAN,

    ---------------------------------------------------------
    -- DATUL
    ---------------------------------------------------------

    kategori_datul VARCHAR(50),
    media_datul VARCHAR(50),

    --------------------------------------------------
    -- TIMESTAMPS
    --------------------------------------------------

    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc', now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc', now()) NOT NULL,
    deleted_at TIMESTAMP WITH TIME ZONE
);

--------------------------------------------------
-- INDEXES
--------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_anggota_nik
ON anggota(nik);

CREATE INDEX IF NOT EXISTS idx_anggota_kategori_anggota
ON anggota(kategori_anggota);

CREATE INDEX IF NOT EXISTS idx_anggota_status_anggota
ON anggota(status_anggota);

CREATE INDEX IF NOT EXISTS idx_anggota_status_mps
ON anggota(status_mps);

CREATE INDEX IF NOT EXISTS idx_anggota_status_iuran
ON anggota(status_iuran);

CREATE INDEX IF NOT EXISTS idx_anggota_cabang
ON anggota(nama_cabang);

CREATE INDEX IF NOT EXISTS idx_anggota_created_at
ON anggota(created_at DESC);

--------------------------------------------------
-- FULL TEXT SEARCH (nama anggota)
--------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_anggota_nama_search
ON anggota
USING gin(to_tsvector('indonesian', nama_anggota));

--------------------------------------------------
-- SOFT DELETE INDEX
--------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_anggota_deleted_at
ON anggota(deleted_at)
WHERE deleted_at IS NULL;

--------------------------------------------------
-- UPDATED_AT TRIGGER
--------------------------------------------------

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc', now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_anggota_updated_at
BEFORE UPDATE ON anggota
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

--------------------------------------------------
-- COMMENTS
--------------------------------------------------

COMMENT ON TABLE anggota IS 'Tabel data anggota pensiunan';

COMMENT ON COLUMN anggota.id IS 'Primary key UUID anggota';
COMMENT ON COLUMN anggota.user_id IS 'Relasi ke auth.users Supabase';
COMMENT ON COLUMN anggota.nik IS 'Nomor Induk Anggota';
COMMENT ON COLUMN anggota.nama_anggota IS 'Nama lengkap anggota';

COMMENT ON COLUMN anggota.kategori_anggota IS 'Kategori anggota (biasa, luar biasa, kehormatan, bukan anggota)';
COMMENT ON COLUMN anggota.status_anggota IS 'Status anggota (pegawai, pasangan, anak, meninggal)';
COMMENT ON COLUMN anggota.status_mps IS 'Status MPS (Manfaat Pensiun Sekaligus)';
COMMENT ON COLUMN anggota.status_iuran IS 'Status pembayaran iuran';

COMMENT ON COLUMN anggota.nama_cabang IS 'Cabang organisasi anggota';

COMMENT ON COLUMN anggota.deleted_at IS 'Timestamp soft delete';


-- =====================================================
-- FILE: 002_create_dana_kematian_table.sql
-- =====================================================

-- =====================================================
-- ENUM TYPES
-- =====================================================

CREATE TYPE status_ahli_waris_enum AS ENUM (
    'istri',
    'suami',
    'anak',
    'keluarga'
);

CREATE TYPE status_proses_dakem_enum AS ENUM (
    'dilaporkan',
    'verifikasi_cabang',
    'proses_pusat',
    'selesai'
);

-- =====================================================
-- TABLE
-- =====================================================

CREATE TABLE dana_kematian (

    --------------------------------------------------
    -- PRIMARY
    --------------------------------------------------

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    anggota_id UUID REFERENCES anggota(id) ON DELETE SET NULL,

    --------------------------------------------------
    -- DATA ANGGOTA
    --------------------------------------------------

    nama_anggota VARCHAR(200) NOT NULL,
    status_anggota status_anggota_enum NOT NULL,
    status_mps status_mps_enum NOT NULL,

    --------------------------------------------------
    -- DATA KEMATIAN
    --------------------------------------------------

    tanggal_meninggal DATE NOT NULL,
    penyebab_meninggal TEXT,

    --------------------------------------------------
    -- DATA PELAPORAN
    --------------------------------------------------

    tanggal_lapor_keluarga DATE,

    cabang_asal_melapor VARCHAR(120) NOT NULL,

    cabang_nama_pelapor VARCHAR(150),
    cabang_nik_pelapor VARCHAR(25),

    --------------------------------------------------
    -- PROSES CABANG
    --------------------------------------------------

    cabang_tanggal_awal_terima_berkas DATE,
    cabang_tanggal_kirim_ke_pusat DATE,

    --------------------------------------------------
    -- PROSES PUSAT
    --------------------------------------------------

    pusat_tanggal_awal_terima DATE,
    pusat_tanggal_validasi DATE,
    pusat_tanggal_selesai DATE,

    --------------------------------------------------
    -- DANA
    --------------------------------------------------

    besaran_dana_kematian NUMERIC(14,2) NOT NULL,

    --------------------------------------------------
    -- PENYERAHAN KE AHLI WARIS
    --------------------------------------------------

    cabang_tanggal_serah_ke_ahli_waris DATE,
    cabang_tanggal_lapor_ke_pusat DATE,

    --------------------------------------------------
    -- DATA AHLI WARIS
    --------------------------------------------------

    nama_ahli_waris VARCHAR(200) NOT NULL,
    status_ahli_waris status_ahli_waris_enum NOT NULL,

    --------------------------------------------------
    -- FILE DOKUMEN
    --------------------------------------------------

    file_sk_pensiun TEXT,
    file_surat_kematian TEXT,
    file_surat_pernyataan_ahli_waris TEXT,
    file_kartu_keluarga TEXT,
    file_e_ktp TEXT,
    file_surat_nikah TEXT,

    --------------------------------------------------
    -- STATUS PROSES
    --------------------------------------------------

    status_proses status_proses_dakem_enum DEFAULT 'dilaporkan',

    --------------------------------------------------
    -- CATATAN
    --------------------------------------------------

    keterangan TEXT,

    --------------------------------------------------
    -- TIMESTAMP
    --------------------------------------------------

    created_at TIMESTAMPTZ DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ DEFAULT timezone('utc', now()),
    deleted_at TIMESTAMPTZ
);

-- =====================================================
-- INDEXING (VERY IMPORTANT)
-- =====================================================

-- Query berdasarkan anggota
CREATE INDEX idx_dakem_anggota
ON dana_kematian(anggota_id);

-- Query laporan per cabang
CREATE INDEX idx_dakem_cabang
ON dana_kematian(cabang_asal_melapor);

-- Query laporan per tanggal meninggal
CREATE INDEX idx_dakem_tanggal_meninggal
ON dana_kematian(tanggal_meninggal DESC);

-- Query proses
CREATE INDEX idx_dakem_status_proses
ON dana_kematian(status_proses);

-- Query laporan per tahun
CREATE INDEX idx_dakem_tahun_meninggal
ON dana_kematian(EXTRACT(YEAR FROM tanggal_meninggal));

-- Soft delete
CREATE INDEX idx_dakem_not_deleted
ON dana_kematian(id)
WHERE deleted_at IS NULL;

-- =====================================================
-- TRIGGER UPDATE UPDATED_AT
-- =====================================================

CREATE OR REPLACE FUNCTION update_dakem_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc', now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_update_dakem_updated_at
BEFORE UPDATE ON dana_kematian
FOR EACH ROW
EXECUTE FUNCTION update_dakem_updated_at();

-- =====================================================
-- COMMENTS
-- =====================================================

COMMENT ON TABLE dana_kematian IS 'Tabel dana kematian anggota P2TEL';

COMMENT ON COLUMN dana_kematian.id IS 'Primary key dana kematian';
COMMENT ON COLUMN dana_kematian.anggota_id IS 'Relasi ke tabel anggota';
COMMENT ON COLUMN dana_kematian.nama_anggota IS 'Nama anggota yang meninggal';
COMMENT ON COLUMN dana_kematian.status_anggota IS 'Status anggota dalam keluarga';
COMMENT ON COLUMN dana_kematian.status_mps IS 'Status MPS anggota';
COMMENT ON COLUMN dana_kematian.tanggal_meninggal IS 'Tanggal meninggal anggota';
COMMENT ON COLUMN dana_kematian.penyebab_meninggal IS 'Penyebab meninggal dunia';
COMMENT ON COLUMN dana_kematian.tanggal_lapor_keluarga IS 'Tanggal keluarga melapor ke cabang';
COMMENT ON COLUMN dana_kematian.cabang_asal_melapor IS 'Cabang tempat laporan awal';
COMMENT ON COLUMN dana_kematian.cabang_nama_pelapor IS 'Nama petugas cabang yang menerima laporan';
COMMENT ON COLUMN dana_kematian.cabang_nik_pelapor IS 'NIK petugas cabang';
COMMENT ON COLUMN dana_kematian.besaran_dana_kematian IS 'Nominal dana kematian yang diberikan';
COMMENT ON COLUMN dana_kematian.nama_ahli_waris IS 'Nama ahli waris penerima dana';
COMMENT ON COLUMN dana_kematian.status_ahli_waris IS 'Hubungan ahli waris dengan anggota';
COMMENT ON COLUMN dana_kematian.status_proses IS 'Status proses dana kematian';
COMMENT ON COLUMN dana_kematian.keterangan IS 'Catatan tambahan proses dana kematian';
COMMENT ON COLUMN dana_kematian.deleted_at IS 'Soft delete timestamp';


-- =====================================================
-- FILE: 003_create_anggota_history_table.sql
-- =====================================================

-- Migration: Create anggota_history table for audit trail
-- This tracks all changes to anggota records for historical analysis and rollback

-- Create history table
CREATE TABLE IF NOT EXISTS anggota_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  anggota_id UUID NOT NULL REFERENCES anggota(id) ON DELETE CASCADE,
  action VARCHAR(10) NOT NULL CHECK (action IN ('CREATE', 'UPDATE', 'DELETE')),
  changed_by UUID REFERENCES auth.users(id),
  changed_data JSONB NOT NULL,
  previous_data JSONB,
  changed_fields TEXT[],
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc', now()) NOT NULL
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_anggota_history_anggota_id ON anggota_history(anggota_id);
CREATE INDEX IF NOT EXISTS idx_anggota_history_created_at ON anggota_history(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_anggota_history_action ON anggota_history(action);
CREATE INDEX IF NOT EXISTS idx_anggota_history_changed_by ON anggota_history(changed_by);

-- Add comments
COMMENT ON TABLE anggota_history IS 'Audit trail for all anggota record changes';
COMMENT ON COLUMN anggota_history.action IS 'Type of action: CREATE, UPDATE, or DELETE';
COMMENT ON COLUMN anggota_history.changed_by IS 'User who made the change';
COMMENT ON COLUMN anggota_history.changed_data IS 'New data after the change';
COMMENT ON COLUMN anggota_history.previous_data IS 'Data before the change (null for CREATE)';
COMMENT ON COLUMN anggota_history.changed_fields IS 'List of fields that were changed';

-- Create trigger function to automatically track changes
CREATE OR REPLACE FUNCTION track_anggota_changes()
RETURNS TRIGGER AS $$
DECLARE
  changed_fields TEXT[] := '{}';
  field_name TEXT;
BEGIN
  -- Determine which fields changed
  IF TG_OP = 'UPDATE' THEN
    -- Check each field for changes
    IF OLD.nik IS DISTINCT FROM NEW.nik THEN
      changed_fields := array_append(changed_fields, 'nik');
    END IF;
    IF OLD.nama_anggota IS DISTINCT FROM NEW.nama_anggota THEN
      changed_fields := array_append(changed_fields, 'nama_anggota');
    END IF;
    IF OLD.kategori_anggota IS DISTINCT FROM NEW.kategori_anggota THEN
      changed_fields := array_append(changed_fields, 'kategori_anggota');
    END IF;
    IF OLD.status_anggota IS DISTINCT FROM NEW.status_anggota THEN
      changed_fields := array_append(changed_fields, 'status_anggota');
    END IF;
    IF OLD.nama_cabang IS DISTINCT FROM NEW.nama_cabang THEN
      changed_fields := array_append(changed_fields, 'nama_cabang');
    END IF;
    IF OLD.kode_cabang IS DISTINCT FROM NEW.kode_cabang THEN
      changed_fields := array_append(changed_fields, 'kode_cabang');
    END IF;
    IF OLD.alamat IS DISTINCT FROM NEW.alamat THEN
      changed_fields := array_append(changed_fields, 'alamat');
    END IF;
    IF OLD.nomor_handphone IS DISTINCT FROM NEW.nomor_handphone THEN
      changed_fields := array_append(changed_fields, 'nomor_handphone');
    END IF;
    IF OLD.email IS DISTINCT FROM NEW.email THEN
      changed_fields := array_append(changed_fields, 'email');
    END IF;
    -- Add more fields as needed

    INSERT INTO anggota_history (
      anggota_id,
      action,
      changed_by,
      changed_data,
      previous_data,
      changed_fields
    ) VALUES (
      NEW.id,
      'UPDATE',
      auth.uid(),
      row_to_json(NEW),
      row_to_json(OLD),
      changed_fields
    );

    RETURN NEW;

  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO anggota_history (
      anggota_id,
      action,
      changed_by,
      changed_data,
      previous_data,
      changed_fields
    ) VALUES (
      OLD.id,
      'DELETE',
      auth.uid(),
      row_to_json(OLD),
      NULL,
      ARRAY['*']::TEXT[]
    );

    RETURN OLD;

  ELSIF TG_OP = 'INSERT' THEN
    INSERT INTO anggota_history (
      anggota_id,
      action,
      changed_by,
      changed_data,
      previous_data,
      changed_fields
    ) VALUES (
      NEW.id,
      'CREATE',
      auth.uid(),
      row_to_json(NEW),
      NULL,
      ARRAY['*']::TEXT[]
    );

    RETURN NEW;
  END IF;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Create triggers
DROP TRIGGER IF EXISTS track_anggota_insert ON anggota;
CREATE TRIGGER track_anggota_insert
  AFTER INSERT ON anggota
  FOR EACH ROW
  EXECUTE FUNCTION track_anggota_changes();

DROP TRIGGER IF EXISTS track_anggota_update ON anggota;
CREATE TRIGGER track_anggota_update
  AFTER UPDATE ON anggota
  FOR EACH ROW
  WHEN (OLD IS DISTINCT FROM NEW)
  EXECUTE FUNCTION track_anggota_changes();

DROP TRIGGER IF EXISTS track_anggota_delete ON anggota;
CREATE TRIGGER track_anggota_delete
  AFTER DELETE ON anggota
  FOR EACH ROW
  EXECUTE FUNCTION track_anggota_changes();


-- =====================================================
-- FILE: 003_create_dana_sosial_table.sql
-- =====================================================

-- Create dana_sosial table for social assistance management
CREATE TABLE IF NOT EXISTS dana_sosial (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Applicant Information
  anggota_id UUID REFERENCES anggota(id) ON DELETE SET NULL,
  nama_pemohon VARCHAR(255) NOT NULL,
  nikap_pemohon VARCHAR(50),
  hubungan_pemohon VARCHAR(100),
  no_telepon VARCHAR(20),

  -- Assistance Details
  jenis_bantuan VARCHAR(100) NOT NULL,
  alasan_pengajuan TEXT NOT NULL,
  jumlah_diajukan DECIMAL(15,2) NOT NULL DEFAULT 0,
  jumlah_disetujui DECIMAL(15,2) DEFAULT 0,

  -- Status and Workflow
  status_pengajuan VARCHAR(50) NOT NULL DEFAULT 'Pending',
  catatan_review TEXT,

  -- Approval Information
  disetujui_oleh VARCHAR(255),
  tanggal_disetujui TIMESTAMP,

  -- Payment Information
  status_penyaluran VARCHAR(50) DEFAULT 'Belum Disalurkan',
  tanggal_penyaluran DATE,
  metode_penyaluran VARCHAR(100),
  nama_penerima_dana VARCHAR(255),
  rekening_tujuan VARCHAR(50),
  bukti_penyaluran TEXT,

  -- Verification
  dokumen_pendukung TEXT[],
  diverifikasi_oleh VARCHAR(255),
  tanggal_verifikasi TIMESTAMP,

  -- Metadata
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP,

  -- Constraints
  CONSTRAINT check_jenis_bantuan CHECK (jenis_bantuan IN ('Medis', 'Pendidikan', 'Bencana Alam', 'Kematian Keluarga', 'Jaminan Sosial', 'Lainnya')),
  CONSTRAINT check_status_pengajuan CHECK (status_pengajuan IN ('Pending', 'Dalam Review', 'Disetujui', 'Ditolak', 'Disalurkan', 'Selesai')),
  CONSTRAINT check_status_penyaluran CHECK (status_penyaluran IN ('Belum Disalurkan', 'Dalam Proses', 'Sudah Disalurkan'))
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_dana_sosial_anggota_id ON dana_sosial(anggota_id);
CREATE INDEX IF NOT EXISTS idx_dana_sosial_status_pengajuan ON dana_sosial(status_pengajuan);
CREATE INDEX IF NOT EXISTS idx_dana_sosial_jenis_bantuan ON dana_sosial(jenis_bantuan);
CREATE INDEX IF NOT EXISTS idx_dana_sosial_created_at ON dana_sosial(created_at);
CREATE INDEX IF NOT EXISTS idx_dana_sosial_deleted_at ON dana_sosial(deleted_at);

-- Create a view for active dana_sosial records (excluding soft-deleted)
CREATE OR REPLACE VIEW dana_sosial_active AS
SELECT *
FROM dana_sosial
WHERE deleted_at IS NULL;

-- Add comments for documentation
COMMENT ON TABLE dana_sosial IS 'Table for managing social assistance applications and disbursements';
COMMENT ON COLUMN dana_sosial.anggota_id IS 'Reference to member if applicant is a member';
COMMENT ON COLUMN dana_sosial.nama_pemohon IS 'Name of the person applying for assistance';
COMMENT ON COLUMN dana_sosial.jenis_bantuan IS 'Type of assistance: Medis, Pendidikan, Bencana Alam, etc.';
COMMENT ON COLUMN dana_sosial.status_pengajuan IS 'Application status workflow';
COMMENT ON COLUMN dana_sosial.status_penyaluran IS 'Disbursement status';
COMMENT ON COLUMN dana_sosial.dokumen_pendukung IS 'Array of supporting document URLs';
COMMENT ON COLUMN dana_sosial.deleted_at IS 'Soft delete timestamp';


-- =====================================================
-- FILE: 003_create_pembayaran_sumbangan_table.sql
-- =====================================================

-- =====================================================
-- ENUM TYPES
-- =====================================================

CREATE TYPE status_pembayaran_enum AS ENUM (
    'pending',
    'paid',
    'failed'
);

CREATE TYPE tipe_sumbangan_enum AS ENUM (
    'sumbangan_bulanan',
    'sumbangan_kematian',
    'sumbangan_khusus',
    'sumbangan_investasi',
    'sumbangan_lainnya'
);

-- =====================================================
-- TABLE
-- =====================================================

CREATE TABLE pembayaran_sumbangan (

    --------------------------------------------------
    -- PRIMARY
    --------------------------------------------------

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    anggota_id UUID REFERENCES anggota(id) ON DELETE SET NULL,

    --------------------------------------------------
    -- DATA ANGGOTA
    --------------------------------------------------

    nama_anggota VARCHAR(200) NOT NULL,
    nik VARCHAR(25),

    --------------------------------------------------
    -- PEMBAYARAN
    --------------------------------------------------

    tanggal_transaksi DATE NOT NULL,
    jumlah_pembayaran NUMERIC(14,2) NOT NULL,

    tipe_sumbangan tipe_sumbangan_enum NOT NULL,

    --------------------------------------------------
    -- STATUS
    --------------------------------------------------

    status_pembayaran status_pembayaran_enum DEFAULT 'pending',

    --------------------------------------------------
    -- REFERENSI
    --------------------------------------------------

    nomor_referensi VARCHAR(50) UNIQUE,
    keterangan_pembayaran TEXT,

    --------------------------------------------------
    -- METODE PEMBAYARAN
    --------------------------------------------------

    metode_pembayaran VARCHAR(50),
    bukti_pembayaran TEXT,

    --------------------------------------------------
    -- VERIFIKASI
    --------------------------------------------------

    tanggal_verifikasi DATE,
    diverifikasi_oleh VARCHAR(150),
    catatan_verifikasi TEXT,

    --------------------------------------------------
    -- TIMESTAMP
    --------------------------------------------------

    created_at TIMESTAMPTZ DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ DEFAULT timezone('utc', now()),
    deleted_at TIMESTAMPTZ
);

-- =====================================================
-- INDEXING (VERY IMPORTANT)
-- =====================================================

-- Query berdasarkan anggota
CREATE INDEX idx_pembayaran_anggota
ON pembayaran_sumbangan(anggota_id);

-- Query laporan per status
CREATE INDEX idx_pembayaran_status
ON pembayaran_sumbangan(status_pembayaran);

-- Query laporan per tipe
CREATE INDEX idx_pembayaran_tipe
ON pembayaran_sumbangan(tipe_sumbangan);

-- Query laporan per tanggal
CREATE INDEX idx_pembayaran_tanggal
ON pembayaran_sumbangan(tanggal_transaksi DESC);

-- Query laporan per bulan/tahun
CREATE INDEX idx_pembayaran_bulan
ON pembayaran_sumbangan(EXTRACT(YEAR FROM tanggal_transaksi), EXTRACT(MONTH FROM tanggal_transaksi));

-- Soft delete
CREATE INDEX idx_pembayaran_not_deleted
ON pembayaran_sumbangan(id)
WHERE deleted_at IS NULL;

-- =====================================================
-- TRIGGER UPDATE UPDATED_AT
-- =====================================================

CREATE OR REPLACE FUNCTION update_pembayaran_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc', now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_update_pembayaran_updated_at
BEFORE UPDATE ON pembayaran_sumbangan
FOR EACH ROW
EXECUTE FUNCTION update_pembayaran_updated_at();

-- =====================================================
-- COMMENTS
-- =====================================================

COMMENT ON TABLE pembayaran_sumbangan IS 'Tabel pembayaran sumbangan anggota P2TEL';

COMMENT ON COLUMN pembayaran_sumbangan.id IS 'Primary key pembayaran sumbangan';
COMMENT ON COLUMN pembayaran_sumbangan.anggota_id IS 'Relasi ke tabel anggota';
COMMENT ON COLUMN pembayaran_sumbangan.nama_anggota IS 'Nama anggota pembayar';
COMMENT ON COLUMN pembayaran_sumbangan.nik IS 'NIK anggota';
COMMENT ON COLUMN pembayaran_sumbangan.tanggal_transaksi IS 'Tanggal pembayaran';
COMMENT ON COLUMN pembayaran_sumbangan.jumlah_pembayaran IS 'Nominal pembayaran';
COMMENT ON COLUMN pembayaran_sumbangan.tipe_sumbangan IS 'Tipe sumbangan';
COMMENT ON COLUMN pembayaran_sumbangan.status_pembayaran IS 'Status pembayaran';
COMMENT ON COLUMN pembayaran_sumbangan.nomor_referensi IS 'Nomor referensi unik';
COMMENT ON COLUMN pembayaran_sumbangan.metode_pembayaran IS 'Metode pembayaran (transfer, tunai, dll)';
COMMENT ON COLUMN pembayaran_sumbangan.bukti_pembayaran IS 'URL bukti pembayaran';
COMMENT ON COLUMN pembayaran_sumbangan.tanggal_verifikasi IS 'Tanggal verifikasi pembayaran';
COMMENT ON COLUMN pembayaran_sumbangan.diverifikasi_oleh IS 'Nama verifikator';
COMMENT ON COLUMN pembayaran_sumbangan.deleted_at IS 'Soft delete timestamp';


-- =====================================================
-- FILE: 004_add_kode_cabang_field.sql
-- =====================================================

-- Migration: Add kode_cabang field to anggota table
-- This adds a branch code field for system reference and improved data management

-- Add kode_cabang column
ALTER TABLE anggota ADD COLUMN kode_cabang VARCHAR(20);

-- Add index for kode_cabang to improve query performance
CREATE INDEX IF NOT EXISTS idx_anggota_kode_cabang
ON anggota(kode_cabang);

-- Add comment for documentation
COMMENT ON COLUMN anggota.kode_cabang IS 'Kode cabang untuk referensi sistem';

-- Optional: Populate with existing cabang codes if you have a mapping function
-- This is commented out as it requires a mapping function that you may need to create
-- UPDATE anggota SET kode_cabang = generate_kode_cabang(nama_cabang);


-- =====================================================
-- FILE: 004_create_arus_kas_table.sql
-- =====================================================

-- =====================================================
-- ENUM TYPES
-- =====================================================

CREATE TYPE jenis_transaksi_enum AS ENUM (
    'masuk',
    'keluar'
);

CREATE TYPE kategori_transaksi_enum AS ENUM (
    'sumbangan_anggota',
    'dana_kematian',
    'dana_sosial',
    'iuran_bulanan',
    'pendapatan_investasi',
    'pendapatan_jasa',
    'pendapatan_lainnya',
    'klaim_kematian',
    'bantuan_sosial',
    'operasional',
    'gaji_dan_tunjangan',
    'biaya_administrasi',
    'biaya_pemasaran',
    'penyusutan',
    'pengeluaran_lainnya'
);

-- =====================================================
-- TABLE
-- =====================================================

CREATE TABLE arus_kas (

    --------------------------------------------------
    -- PRIMARY
    --------------------------------------------------

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    --------------------------------------------------
    -- TRANSAKSI
    --------------------------------------------------

    tanggal_transaksi DATE NOT NULL,
    jenis_transaksi jenis_transaksi_enum NOT NULL,
    kategori_transaksi kategori_transaksi_enum NOT NULL,

    jumlah_transaksi NUMERIC(14,2) NOT NULL,

    --------------------------------------------------
    -- DESKRIPSI
    --------------------------------------------------

    deskripsi VARCHAR(500) NOT NULL,
    nomor_referensi VARCHAR(50) UNIQUE,

    --------------------------------------------------
    -- RELASI (OPTIONAL)
    --------------------------------------------------

    anggota_id UUID REFERENCES anggota(id) ON DELETE SET NULL,
    dana_kematian_id UUID REFERENCES dana_kematian(id) ON DELETE SET NULL,
    dana_sosial_id UUID REFERENCES dana_sosial(id) ON DELETE SET NULL,
    pembayaran_sumbangan_id UUID REFERENCES pembayaran_sumbangan(id) ON DELETE SET NULL,

    --------------------------------------------------
    -- SALDO
    --------------------------------------------------

    saldo_awal NUMERIC(14,2),
    saldo_akhir NUMERIC(14,2),

    --------------------------------------------------
    -- METODE PEMBAYARAN
    --------------------------------------------------

    metode_pembayaran VARCHAR(50),
    akun_bank VARCHAR(50),

    --------------------------------------------------
    -- DOKUMENTASI
    --------------------------------------------------

    bukti_transaksi TEXT,
    catatan TEXT,

    --------------------------------------------------
    -- TIMESTAMP
    --------------------------------------------------

    created_at TIMESTAMPTZ DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ DEFAULT timezone('utc', now()),
    deleted_at TIMESTAMPTZ
);

-- =====================================================
-- INDEXING (VERY IMPORTANT)
-- =====================================================

-- Query berdasarkan tanggal
CREATE INDEX idx_arus_kas_tanggal
ON arus_kas(tanggal_transaksi DESC);

-- Query berdasarkan jenis transaksi
CREATE INDEX idx_arus_kas_jenis
ON arus_kas(jenis_transaksi);

-- Query berdasarkan kategori
CREATE INDEX idx_arus_kas_kategori
ON arus_kas(kategori_transaksi);

-- Query berdasarkan anggota
CREATE INDEX idx_arus_kas_anggota
ON arus_kas(anggota_id);

-- Query laporan bulanan
CREATE INDEX idx_arus_kas_bulan
ON arus_kas(EXTRACT(YEAR FROM tanggal_transaksi), EXTRACT(MONTH FROM tanggal_transaksi));

-- Query laporan tahunan
CREATE INDEX idx_arus_kas_tahun
ON arus_kas(EXTRACT(YEAR FROM tanggal_transaksi));

-- Soft delete
CREATE INDEX idx_arus_kas_not_deleted
ON arus_kas(id)
WHERE deleted_at IS NULL;

-- =====================================================
-- TRIGGER UPDATE UPDATED_AT
-- =====================================================

CREATE OR REPLACE FUNCTION update_arus_kas_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc', now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_update_arus_kas_updated_at
BEFORE UPDATE ON arus_kas
FOR EACH ROW
EXECUTE FUNCTION update_arus_kas_updated_at();

-- =====================================================
-- COMMENTS
-- =====================================================

COMMENT ON TABLE arus_kas IS 'Tabel arus kas (cash flow) organisasi';

COMMENT ON COLUMN arus_kas.id IS 'Primary key arus kas';
COMMENT ON COLUMN arus_kas.tanggal_transaksi IS 'Tanggal transaksi';
COMMENT ON COLUMN arus_kas.jenis_transaksi IS 'Jenis transaksi (masuk/keluar)';
COMMENT ON COLUMN arus_kas.kategori_transaksi IS 'Kategori transaksi';
COMMENT ON COLUMN arus_kas.jumlah_transaksi IS 'Nominal transaksi';
COMMENT ON COLUMN arus_kas.deskripsi IS 'Deskripsi transaksi';
COMMENT ON COLUMN arus_kas.nomor_referensi IS 'Nomor referensi unik';
COMMENT ON COLUMN arus_kas.saldo_awal IS 'Saldo sebelum transaksi';
COMMENT ON COLUMN arus_kas.saldo_akhir IS 'Saldo setelah transaksi';
COMMENT ON COLUMN arus_kas.metode_pembayaran IS 'Metode pembayaran';
COMMENT ON COLUMN arus_kas.akun_bank IS 'Akun bank yang digunakan';
COMMENT ON COLUMN arus_kas.bukti_transaksi IS 'URL bukti transaksi';
COMMENT ON COLUMN arus_kas.deleted_at IS 'Soft delete timestamp';


-- =====================================================
-- FILE: 005_create_laporan_periode_table.sql
-- =====================================================

-- =====================================================
-- ENUM TYPES
-- =====================================================

CREATE TYPE tipe_laporan_enum AS ENUM (
    'harian',
    'bulanan',
    'tahunan'
);

CREATE TYPE status_laporan_enum AS ENUM (
    'draft',
    'generated',
    'verified',
    'approved'
);

-- =====================================================
-- TABLE
-- =====================================================

CREATE TABLE laporan_periode (

    --------------------------------------------------
    -- PRIMARY
    --------------------------------------------------

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    --------------------------------------------------
    -- PERIODE
    --------------------------------------------------

    tipe_laporan tipe_laporan_enum NOT NULL,
    tanggal_mulai DATE NOT NULL,
    tanggal_selesai DATE NOT NULL,

    --------------------------------------------------
    -- PENDAPATAN
    --------------------------------------------------

    total_pendapatan NUMERIC(14,2) NOT NULL,
    sumbangan_anggota NUMERIC(14,2) DEFAULT 0,
    dana_kematian NUMERIC(14,2) DEFAULT 0,
    dana_sosial NUMERIC(14,2) DEFAULT 0,
    pendapatan_investasi NUMERIC(14,2) DEFAULT 0,
    pendapatan_jasa NUMERIC(14,2) DEFAULT 0,
    pendapatan_lainnya NUMERIC(14,2) DEFAULT 0,

    --------------------------------------------------
    -- PENGELUARAN
    --------------------------------------------------

    total_pengeluaran NUMERIC(14,2) NOT NULL,
    klaim_kematian NUMERIC(14,2) DEFAULT 0,
    bantuan_sosial NUMERIC(14,2) DEFAULT 0,
    operasional NUMERIC(14,2) DEFAULT 0,
    gaji_dan_tunjangan NUMERIC(14,2) DEFAULT 0,
    biaya_administrasi NUMERIC(14,2) DEFAULT 0,
    biaya_pemasaran NUMERIC(14,2) DEFAULT 0,
    penyusutan NUMERIC(14,2) DEFAULT 0,
    pengeluaran_lainnya NUMERIC(14,2) DEFAULT 0,

    --------------------------------------------------
    -- LABA RUGI
    --------------------------------------------------

    laba_bersih NUMERIC(14,2) NOT NULL,
    marjin_laba NUMERIC(5,2),

    --------------------------------------------------
    -- ARUS KAS
    --------------------------------------------------

    kas_masuk NUMERIC(14,2) DEFAULT 0,
    kas_keluar NUMERIC(14,2) DEFAULT 0,
    arus_kas_bersih NUMERIC(14,2) DEFAULT 0,

    --------------------------------------------------
    -- NERACA
    --------------------------------------------------

    total_aset NUMERIC(14,2) DEFAULT 0,
    total_kewajiban NUMERIC(14,2) DEFAULT 0,
    total_ekuitas NUMERIC(14,2) DEFAULT 0,

    --------------------------------------------------
    -- STATISTIK
    --------------------------------------------------

    jumlah_transaksi INTEGER DEFAULT 0,
    jumlah_anggota INTEGER DEFAULT 0,

    --------------------------------------------------
    -- STATUS
    --------------------------------------------------

    status_laporan status_laporan_enum DEFAULT 'draft',

    --------------------------------------------------
    -- DOKUMENTASI
    --------------------------------------------------

    catatan TEXT,
    dibuat_olez VARCHAR(150),
    diverifikasi_oleh VARCHAR(150),
    tanggal_disetujui DATE,

    file_laporan TEXT,

    --------------------------------------------------
    -- TIMESTAMP
    --------------------------------------------------

    created_at TIMESTAMPTZ DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ DEFAULT timezone('utc', now()),
    deleted_at TIMESTAMPTZ
);

-- =====================================================
-- INDEXING (VERY IMPORTANT)
-- =====================================================

-- Query berdasarkan tipe laporan
CREATE INDEX idx_laporan_tipe
ON laporan_periode(tipe_laporan);

-- Query berdasarkan periode
CREATE INDEX idx_laporan_periode
ON laporan_periode(tanggal_mulai DESC, tanggal_selesai DESC);

-- Query laporan bulanan
CREATE INDEX idx_laporan_bulan
ON laporan_periode(EXTRACT(YEAR FROM tanggal_mulai), EXTRACT(MONTH FROM tanggal_mulai));

-- Query laporan tahunan
CREATE INDEX idx_laporan_tahun
ON laporan_periode(EXTRACT(YEAR FROM tanggal_mulai));

-- Query berdasarkan status
CREATE INDEX idx_laporan_status
ON laporan_periode(status_laporan);

-- Soft delete
CREATE INDEX idx_laporan_not_deleted
ON laporan_periode(id)
WHERE deleted_at IS NULL;

-- =====================================================
-- TRIGGER UPDATE UPDATED_AT
-- =====================================================

CREATE OR REPLACE FUNCTION update_laporan_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc', now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_update_laporan_updated_at
BEFORE UPDATE ON laporan_periode
FOR EACH ROW
EXECUTE FUNCTION update_laporan_updated_at();

-- =====================================================
-- COMMENTS
-- =====================================================

COMMENT ON TABLE laporan_periode IS 'Tabel laporan keuangan periodik (harian, bulanan, tahunan)';

COMMENT ON COLUMN laporan_periode.id IS 'Primary key laporan periode';
COMMENT ON COLUMN laporan_periode.tipe_laporan IS 'Tipe laporan (harian, bulanan, tahunan)';
COMMENT ON COLUMN laporan_periode.tanggal_mulai IS 'Tanggal mulai periode';
COMMENT ON COLUMN laporan_periode.tanggal_selesai IS 'Tanggal selesai periode';
COMMENT ON COLUMN laporan_periode.total_pendapatan IS 'Total pendapatan periode';
COMMENT ON COLUMN laporan_periode.total_pengeluaran IS 'Total pengeluaran periode';
COMMENT ON COLUMN laporan_periode.laba_bersih IS 'Laba bersih periode';
COMMENT ON COLUMN laporan_periode.marjin_laba IS 'Marjin laba dalam persentase';
COMMENT ON COLUMN laporan_periode.jumlah_transaksi IS 'Total transaksi periode';
COMMENT ON COLUMN laporan_periode.status_laporan IS 'Status laporan';
COMMENT ON COLUMN laporan_periode.file_laporan IS 'URL file laporan PDF/Excel';
COMMENT ON COLUMN laporan_periode.deleted_at IS 'Soft delete timestamp';


-- =====================================================
-- FILE: 006_enhance_dana_kematian_workflow.sql
-- =====================================================

-- =====================================================
-- ENHANCE DANA KEMATIAN TABLE FOR WORKFLOW
-- =====================================================

-- Add new columns to support enhanced workflow
ALTER TABLE dana_kematian
ADD COLUMN IF NOT EXISTS nikap VARCHAR(25),
ADD COLUMN IF NOT EXISTS tempat_meninggal VARCHAR(255),
ADD COLUMN IF NOT EXISTS cabang_kontak_pelapor VARCHAR(50),
ADD COLUMN IF NOT EXISTS cabang_petugas_verifikator VARCHAR(255),
ADD COLUMN IF NOT EXISTS cabang_status_kelengkapan VARCHAR(50)
    CHECK (cabang_status_kelengkapan IN ('lengkap', 'kurang', 'tidak_lengkap')),
ADD COLUMN IF NOT EXISTS cabang_catatan_verifikasi TEXT,
ADD COLUMN IF NOT EXISTS pusat_petugas_validator VARCHAR(255),
ADD COLUMN IF NOT EXISTS pusat_petugas_approver VARCHAR(255),
ADD COLUMN IF NOT EXISTS pusat_nomor_referensi VARCHAR(100) UNIQUE,
ADD COLUMN IF NOT EXISTS kategori_dana VARCHAR(50)
    CHECK (kategori_dana IN ('rutin', 'khusus', 'premi', 'lainnya')),
ADD COLUMN IF NOT EXISTS metode_penyaluran VARCHAR(50)
    CHECK (metode_penyaluran IN ('transfer', 'tunai')),
ADD COLUMN IF NOT EXISTS rekening_tujuan VARCHAR(100),
ADD COLUMN IF NOT EXISTS bank_tujuan VARCHAR(100),
ADD COLUMN IF NOT EXISTS cabang_petugas_penyerah VARCHAR(255),
ADD COLUMN IF NOT EXISTS cabang_bukti_penyerahan TEXT,
ADD COLUMN IF NOT EXISTS nik_ahli_waris VARCHAR(25),
ADD COLUMN IF NOT EXISTS alamat_ahli_waris TEXT,
ADD COLUMN IF NOT EXISTS no_hp_ahli_waris VARCHAR(20),
ADD COLUMN IF NOT EXISTS file_buku_rekening TEXT,
ADD COLUMN IF NOT EXISTS file_surat_kuasa TEXT,
ADD COLUMN IF NOT EXISTS file_lainnya TEXT[],
ADD COLUMN IF NOT EXISTS alasan_penolakan TEXT,
ADD COLUMN IF NOT EXISTS dokumen_kurang TEXT[];

-- Update status enum to include more workflow states
-- First, create new enum type
-- (DROP view dependen dulu agar ALTER TYPE aman saat rerun — view dibuat ulang di bawah)
DROP VIEW IF EXISTS v_dana_kematian_summary CASCADE;
DROP VIEW IF EXISTS v_dana_kematian_processing_time CASCADE;
DROP VIEW IF EXISTS v_dana_kematian_kelengkapan_dokumen CASCADE;
CREATE TYPE status_proses_dakem_enum_new AS ENUM (
    'dilaporkan',
    'pending_dokumen',
    'verifikasi_cabang',
    'proses_pusat',
    'penyaluran',
    'selesai',
    'ditolak'
);

-- Migrate existing data
ALTER TABLE dana_kematian
    ALTER COLUMN status_proses DROP DEFAULT;

DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN SELECT id, status_proses FROM dana_kematian LOOP
        UPDATE dana_kematian
        SET status_proses = r.status_proses::text
        WHERE id = r.id;
    END LOOP;
END $$;

ALTER TABLE dana_kematian
    ALTER COLUMN status_proses TYPE status_proses_dakem_enum_new
    USING status_proses::text::status_proses_dakem_enum_new,
    ALTER COLUMN status_proses SET DEFAULT 'dilaporkan',
    ALTER COLUMN status_proses SET NOT NULL;

-- Drop old type and rename new one
DROP TYPE IF EXISTS status_proses_dakem_enum;
ALTER TYPE status_proses_dakem_enum_new RENAME TO status_proses_dakem_enum;

-- =====================================================
-- CREATE DOCUMENTS TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS dokumen_kematian (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dana_kematian_id UUID NOT NULL REFERENCES dana_kematian(id) ON DELETE CASCADE,

    jenis_dokumen VARCHAR(50) NOT NULL
        CHECK (jenis_dokumen IN (
            'surat_kematian',
            'sk_pensiun',
            'surat_ahli_waris',
            'kartu_keluarga',
            'ktp_ahli_waris',
            'surat_nikah',
            'buku_rekening',
            'surat_kuasa',
            'lainnya'
        )),

    nama_file VARCHAR(255) NOT NULL,
    url_file TEXT NOT NULL,
    ukuran_file BIGINT,
    mime_type VARCHAR(100),

    diupload_oleh UUID NOT NULL,
    tanggal_upload TIMESTAMPTZ DEFAULT timezone('utc', now()),

    status_verifikasi VARCHAR(20) DEFAULT 'pending'
        CHECK (status_verifikasi IN ('valid', 'invalid', 'pending', 'perlu_perbaikan')),
    catatan_verifikasi TEXT,
    diverifikasi_oleh UUID,
    tanggal_verifikasi TIMESTAMPTZ,

    created_at TIMESTAMPTZ DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ DEFAULT timezone('utc', now()),
    deleted_at TIMESTAMPTZ
);

-- Indexes for documents
CREATE INDEX idx_dokumen_kematian_claim ON dokumen_kematian(dana_kematian_id);
CREATE INDEX idx_dokumen_kematian_jenis ON dokumen_kematian(jenis_dokumen);
CREATE INDEX idx_dokumen_kematian_status ON dokumen_kematian(status_verifikasi);
CREATE INDEX idx_dokumen_kematian_not_deleted ON dokumen_kematian(id) WHERE deleted_at IS NULL;

-- Trigger for updated_at
CREATE TRIGGER trg_update_dokumen_kematian_updated_at
BEFORE UPDATE ON dokumen_kematian
FOR EACH ROW
EXECUTE FUNCTION update_dakem_updated_at();

-- Comment
COMMENT ON TABLE dokumen_kematian IS 'Dokumen pendukung klaim dana kematian';

-- =====================================================
-- CREATE PROCESS HISTORY TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS riwayat_proses_dakem (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dana_kematian_id UUID NOT NULL REFERENCES dana_kematian(id) ON DELETE CASCADE,

    status_dari VARCHAR(50) NOT NULL,
    status_ke VARCHAR(50) NOT NULL,

    actor_id UUID NOT NULL,
    actor_role VARCHAR(20) NOT NULL
        CHECK (actor_role IN ('cabang', 'pusat', 'system')),
    actor_nama VARCHAR(255) NOT NULL,
    actor_cabang VARCHAR(120),

    catatan TEXT,
    data_perubahan JSONB,

    timestamp TIMESTAMPTZ DEFAULT timezone('utc', now()),

    created_at TIMESTAMPTZ DEFAULT timezone('utc', now())
);

-- Indexes for history
CREATE INDEX idx_riwayat_dakem_claim ON riwayat_proses_dakem(dana_kematian_id, timestamp DESC);
CREATE INDEX idx_riwayat_dakem_actor ON riwayat_proses_dakem(actor_id);
CREATE INDEX idx_riwayat_dakem_transition ON riwayat_proses_dakem(status_dari, status_ke);

-- Comment
COMMENT ON TABLE riwayat_proses_dakem IS 'Riwayat perubahan status proses dana kematian';

-- =====================================================
-- CREATE BENEFIT CALCULATION TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS perhitungan_dana_kematian (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dana_kematian_id UUID NOT NULL REFERENCES dana_kematian(id) ON DELETE CASCADE,

    kategori_anggota VARCHAR(50) NOT NULL,
    masa_kerja_tahun INTEGER NOT NULL,
    masa_kerja_bulan INTEGER DEFAULT 0,
    status_mps VARCHAR(20) NOT NULL,

    dasar_perhitungan NUMERIC(14,2) NOT NULL,
    tambahan_keluarga NUMERIC(14,2) DEFAULT 0,
    tambahan_mps NUMERIC(14,2) DEFAULT 0,
    tambahan_lainnya NUMERIC(14,2) DEFAULT 0,
    potongan NUMERIC(14,2) DEFAULT 0,

    total_dana NUMERIC(14,2) NOT NULL,

    rumus_perhitungan TEXT NOT NULL,
    detail_perhitungan JSONB,

    dihitung_oleh UUID NOT NULL,
    tanggal_perhitungan TIMESTAMPTZ DEFAULT timezone('utc', now()),
    disetujui_oleh UUID,
    tanggal_persetujuan TIMESTAMPTZ,

    created_at TIMESTAMPTZ DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ DEFAULT timezone('utc', now())
);

-- Indexes for calculations
CREATE INDEX idx_perhitungan_dakem_claim ON perhitungan_dana_kematian(dana_kematian_id);
CREATE INDEX idx_perhitungan_dakem_dihitung_oleh ON perhitungan_dana_kematian(dihitung_oleh);

-- Trigger for updated_at
CREATE TRIGGER trg_update_perhitungan_dakem_updated_at
BEFORE UPDATE ON perhitungan_dana_kematian
FOR EACH ROW
EXECUTE FUNCTION update_dakem_updated_at();

-- Comment
COMMENT ON TABLE perhitungan_dana_kematian IS 'Perhitungan besaran dana kematian';

-- =====================================================
-- CREATE AUDIT/TRACKING TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS audit_dana_kematian (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dana_kematian_id UUID NOT NULL REFERENCES dana_kematian(id) ON DELETE CASCADE,

    action VARCHAR(50) NOT NULL
        CHECK (action IN ('create', 'update', 'transition', 'approve', 'reject', 'distribute', 'document_upload', 'calculate')),
    actor_id UUID NOT NULL,
    actor_role VARCHAR(20) NOT NULL
        CHECK (actor_role IN ('cabang', 'pusat', 'admin', 'system')),
    actor_nama VARCHAR(255) NOT NULL,
    actor_ip VARCHAR(45),
    actor_user_agent TEXT,

    old_data JSONB,
    new_data JSONB,
    changes JSONB,

    created_at TIMESTAMPTZ DEFAULT timezone('utc', now())
);

-- Indexes for audit
CREATE INDEX idx_audit_dakem_claim ON audit_dana_kematian(dana_kematian_id, created_at DESC);
CREATE INDEX idx_audit_dakem_action ON audit_dana_kematian(action);
CREATE INDEX idx_audit_dakem_actor ON audit_dana_kematian(actor_id);

-- Comment
COMMENT ON TABLE audit_dana_kematian IS 'Audit trail untuk semua aktivitas dana kematian';

-- =====================================================
-- CREATE TRIGGER FUNCTION FOR AUTOMATIC HISTORY
-- =====================================================

CREATE OR REPLACE FUNCTION log_dana_kematian_transition()
RETURNS TRIGGER AS $$
DECLARE
    actor_data JSON;
BEGIN
    -- Extract actor information from new data
    actor_data := COALESCE(NEW.data_perubahan->'actor', '{}'::json);

    -- Create history entry
    INSERT INTO riwayat_proses_dakem (
        dana_kematian_id,
        status_dari,
        status_ke,
        actor_id,
        actor_role,
        actor_nama,
        actor_cabang,
        catatan,
        data_perubahan
    )
    VALUES (
        NEW.id,
        OLD.status_proses,
        NEW.status_proses,
        actor_data->>'actor_id',
        actor_data->>'actor_role',
        actor_data->>'actor_nama',
        actor_data->>'actor_cabang',
        actor_data->>'catatan',
        NEW.data_perubahan
    );

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for status changes
DROP TRIGGER IF EXISTS trg_log_status_change ON dana_kematian;
CREATE TRIGGER trg_log_status_change
AFTER UPDATE OF status_proses ON dana_kematian
FOR EACH ROW
WHEN (OLD.status_proses IS DISTINCT FROM NEW.status_proses)
EXECUTE FUNCTION log_dana_kematian_transition();

-- =====================================================
-- CREATE TRIGGER FUNCTION FOR AUDIT
-- =====================================================

CREATE OR REPLACE FUNCTION audit_dana_kematian_changes()
RETURNS TRIGGER AS $$
BEGIN
    IF (TG_OP = 'INSERT') THEN
        INSERT INTO audit_dana_kematian (
            dana_kematian_id,
            action,
            actor_id,
            actor_role,
            actor_nama,
            new_data,
            changes
        )
        VALUES (
            NEW.id,
            'create',
            NEW.data_perubahan->>'actor_id',
            NEW.data_perubahan->>'actor_role',
            NEW.data_perubahan->>'actor_nama',
            row_to_json(NEW),
            jsonb_build_object('created', NEW)
        );
        RETURN NEW;
    ELSIF (TG_OP = 'UPDATE') THEN
        -- Only log if significant fields changed
        IF (OLD.status_proses IS DISTINCT FROM NEW.status_proses OR
            OLD.besaran_dana_kematian IS DISTINCT FROM NEW.besaran_dana_kematian OR
            OLD.nama_ahli_waris IS DISTINCT FROM NEW.nama_ahli_waris) THEN

            INSERT INTO audit_dana_kematian (
                dana_kematian_id,
                action,
                actor_id,
                actor_role,
                actor_nama,
                old_data,
                new_data,
                changes
            )
            VALUES (
                NEW.id,
                CASE
                    WHEN OLD.status_proses IS DISTINCT FROM NEW.status_proses THEN 'transition'
                    WHEN OLD.besaran_dana_kematian IS DISTINCT FROM NEW.besaran_dana_kematian THEN 'calculate'
                    ELSE 'update'
                END,
                NEW.data_perubahan->>'actor_id',
                NEW.data_perubahan->>'actor_role',
                NEW.data_perdangan->>'actor_nama',
                row_to_json(OLD),
                row_to_json(NEW),
                jsonb_build_object(
                    'status_proses', array[OLD.status_proses, NEW.status_proses],
                    'besaran_dana', array[OLD.besaran_dana_kematian, NEW.besaran_dana_kematian]
                )
            );
        END IF;
        RETURN NEW;
    ELSIF (TG_OP = 'DELETE') THEN
        INSERT INTO audit_dana_kematian (
            dana_kematian_id,
            action,
            actor_id,
            actor_role,
            actor_nama,
            old_data,
            changes
        )
        VALUES (
            OLD.id,
            'delete',
            'system',
            'system',
            'System',
            row_to_json(OLD),
            jsonb_build_object('deleted', OLD.deleted_at)
        );
        RETURN OLD;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Create audit trigger
DROP TRIGGER IF EXISTS trg_audit_dana_kematian ON dana_kematian;
CREATE TRIGGER trg_audit_dana_kematian
AFTER INSERT OR UPDATE OR DELETE ON dana_kematian
FOR EACH ROW
EXECUTE FUNCTION audit_dana_kematian_changes();

-- =====================================================
-- CREATE VIEWS FOR REPORTING
-- =====================================================

-- View for current status summary
CREATE OR REPLACE VIEW v_dana_kematian_summary AS
SELECT
    dk.status_proses,
    dk.cabang_asal_melapor,
    COUNT(*) as total,
    SUM(dk.besaran_dana_kematian) as total_dana,
    COUNT(*) FILTER (WHERE dk.status_proses = 'selesai') as selesai,
    COUNT(*) FILTER (WHERE dk.status_proses IN ('dilaporkan', 'pending_dokumen', 'verifikasi_cabang', 'proses_pusat', 'penyaluran')) as proses
FROM dana_kematian dk
WHERE dk.deleted_at IS NULL
GROUP BY dk.status_proses, dk.cabang_asal_melapor;

-- View for processing time statistics
CREATE OR REPLACE VIEW v_dana_kematian_processing_time AS
SELECT
    dk.id,
    dk.nama_anggota,
    dk.cabang_asal_melapor,
    dk.status_proses,
    dk.tanggal_lapor_keluarga,
    dk.cabang_tanggal_awal_terima_berkas,
    dk.cabang_tanggal_kirim_ke_pusat,
    dk.pusat_tanggal_awal_terima,
    dk.pusat_tanggal_validasi,
    dk.pusat_tanggal_selesai,
    dk.cabang_tanggal_serah_ke_ahli_waris,
    dk.cabang_tanggal_lapor_ke_pusat,
    EXTRACT(EPOCH FROM (COALESCE(dk.cabang_tanggal_lapor_ke_pusat, NOW()) - dk.tanggal_lapor_keluarga))/86400 as total_hari,
    (dk.pusat_tanggal_validasi - dk.cabang_tanggal_kirim_ke_pusat) as hari_pusat_verifikasi,
    (dk.cabang_tanggal_serah_ke_ahli_waris - dk.pusat_tanggal_selesai) as hari_penyaluran
FROM dana_kematian dk
WHERE dk.deleted_at IS NULL
    AND dk.status_proses = 'selesai';

-- View for document completeness
CREATE OR REPLACE VIEW v_dana_kematian_kelengkapan_dokumen AS
SELECT
    dk.id,
    dk.nama_anggota,
    dk.status_proses,
    dk.cabang_status_kelengkapan,
    COUNT(DISTINCT doc.id) as total_dokumen,
    COUNT(DISTINCT doc.id) FILTER (WHERE doc.status_verifikasi = 'valid') as dokumen_valid,
    COUNT(DISTINCT doc.id) FILTER (WHERE doc.status_verifikasi = 'pending') as dokumen_pending,
    CASE
        WHEN dk.cabang_status_kelengkapan = 'lengkap' THEN true
        ELSE false
    END as is_lengkap
FROM dana_kematian dk
LEFT JOIN dokumen_kematian doc ON doc.dana_kematian_id = dk.id AND doc.deleted_at IS NULL
WHERE dk.deleted_at IS NULL
GROUP BY dk.id, dk.nama_anggota, dk.status_proses, dk.cabang_status_kelengkapan;

-- =====================================================
-- ADD COMMENTS FOR NEW COLUMNS
-- =====================================================

COMMENT ON COLUMN dana_kematian.nikap IS 'Nomor Induk Karyawan Anggota Pensiun';
COMMENT ON COLUMN dana_kematian.tempat_meninggal IS 'Tempat meninggal anggota';
COMMENT ON COLUMN dana_kematian.cabang_kontak_pelapor IS 'Nomor kontak pelapor';
COMMENT ON COLUMN dana_kematian.cabang_petugas_verifikator IS 'Nama petugas cabang yang memverifikasi';
COMMENT ON COLUMN dana_kematian.cabang_status_kelengkapan IS 'Status kelengkapan dokumen: lengkap, kurang, tidak_lengkap';
COMMENT ON COLUMN dana_kematian.cabang_catatan_verifikasi IS 'Catatan hasil verifikasi cabang';
COMMENT ON COLUMN dana_kematian.pusat_petugas_validator IS 'Nama petugas pusat yang memvalidasi';
COMMENT ON COLUMN dana_kematian.pusat_petugas_approver IS 'Nama petugas pusat yang menyetujui';
COMMENT ON COLUMN dana_kematian.pusat_nomor_referensi IS 'Nomor referensi klaim dari pusat';
COMMENT ON COLUMN dana_kematian.kategori_dana IS 'Kategori dana: rutin, khusus, premi';
COMMENT ON COLUMN dana_kematian.metode_penyaluran IS 'Metode penyaluran dana: transfer, tunai';
COMMENT ON COLUMN dana_kematian.rekening_tujuan IS 'Nomor rekening tujuan penyaluran';
COMMENT ON COLUMN dana_kematian.bank_tujuan IS 'Nama bank tujuan';
COMMENT ON COLUMN dana_kematian.cabang_petugas_penyerah IS 'Nama petugas yang menyerahkan dana';
COMMENT ON COLUMN dana_kematian.cabang_bukti_penyerahan IS 'URL bukti penyerahan dana (foto/dokumen)';
COMMENT ON COLUMN dana_kematian.nik_ahli_waris IS 'Nomor KTP ahli waris';
COMMENT ON COLUMN dana_kematian.alamat_ahli_waris IS 'Alamat lengkap ahli waris';
COMMENT ON COLUMN dana_kematian.no_hp_ahli_waris IS 'Nomor handphone ahli waris';
COMMENT ON COLUMN dana_kematian.file_buku_rekening IS 'File buku rekening ahli waris';
COMMENT ON COLUMN dana_kematian.file_surat_kuasa IS 'File surat kuasa (jika ada)';
COMMENT ON COLUMN dana_kematian.file_lainnya IS 'File dokumentasi lainnya (array)';
COMMENT ON COLUMN dana_kematian.alasan_penolakan IS 'Alasan penolakan klaim';
COMMENT ON COLUMN dana_kematian.dokumen_kurang IS 'Daftar dokumen yang kurang (array)';


-- =====================================================
-- FILE: 007_create_wilayah_tables.sql
-- =====================================================

-- Migration: Create Wilayah Indonesia Tables
-- This migration creates tables for Indonesian administrative regions

-- Table: provinces (Provinsi)
CREATE TABLE IF NOT EXISTS provinces (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Table: regencies (Kota/Kabupaten)
CREATE TABLE IF NOT EXISTS regencies (
  id TEXT PRIMARY KEY,
  province_id TEXT NOT NULL REFERENCES provinces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Table: districts (Kecamatan)
CREATE TABLE IF NOT EXISTS districts (
  id TEXT PRIMARY KEY,
  regency_id TEXT NOT NULL REFERENCES regencies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Table: villages (Kelurahan/Desa)
CREATE TABLE IF NOT EXISTS villages (
  id TEXT PRIMARY KEY,
  district_id TEXT NOT NULL REFERENCES districts(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_regencies_province_id ON regencies(province_id);
CREATE INDEX IF NOT EXISTS idx_districts_regency_id ON districts(regency_id);
CREATE INDEX IF NOT EXISTS idx_villages_district_id ON villages(district_id);

-- Enable Row Level Security (RLS)
ALTER TABLE provinces ENABLE ROW LEVEL SECURITY;
ALTER TABLE regencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE districts ENABLE ROW LEVEL SECURITY;
ALTER TABLE villages ENABLE ROW LEVEL SECURITY;

-- Create policies for public read access (wilayah data is public reference data)
CREATE POLICY "Allow public read access on provinces"
  ON provinces FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Allow public read access on regencies"
  ON regencies FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Allow public read access on districts"
  ON districts FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Allow public read access on villages"
  ON villages FOR SELECT
  TO public
  USING (true);

-- Create policies for authenticated users to manage data (optional - only admins should insert/update)
CREATE POLICY "Allow authenticated users to manage provinces"
  ON provinces FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to manage regencies"
  ON regencies FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to manage districts"
  ON districts FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to manage villages"
  ON villages FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = TIMEZONE('utc'::text, NOW());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for updated_at
CREATE TRIGGER update_provinces_updated_at
  BEFORE UPDATE ON provinces
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_regencies_updated_at
  BEFORE UPDATE ON regencies
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_districts_updated_at
  BEFORE UPDATE ON districts
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_villages_updated_at
  BEFORE UPDATE ON villages
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Add comments
COMMENT ON TABLE provinces IS 'Tabel Provinsi di Indonesia';
COMMENT ON TABLE regencies IS 'Tabel Kota/Kabupaten di Indonesia';
COMMENT ON TABLE districts IS 'Tabel Kecamatan di Indonesia';
COMMENT ON TABLE villages IS 'Tabel Kelurahan/Desa di Indonesia';


-- =====================================================
-- FILE: 008_create_nik_inheritance_tables.sql
-- =====================================================

-- Migration: Create nik_master and nik_kepemilikan tables
-- For managing NIK inheritance system when pensioner passes away

-- =========================================================
-- NIK MASTER TABLE
-- =========================================================
-- Stores NIK records when the original pensioner passes away
-- One NIK can be inherited by multiple family members over time

CREATE TABLE nik_master (

    -- Primary key
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- NIK dari pensiunan asli (tidak berubah)
    nik VARCHAR(20) NOT NULL UNIQUE,

    --------------------------------------------------
    -- TIMESTAMPS
    --------------------------------------------------

    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc', now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc', now()) NOT NULL
);

--------------------------------------------------
-- INDEXES
--------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_nik_master_nik
ON nik_master(nik);

CREATE INDEX IF NOT EXISTS idx_nik_master_created_at
ON nik_master(created_at DESC);

--------------------------------------------------
-- UPDATED_AT TRIGGER
--------------------------------------------------

CREATE TRIGGER update_nik_master_updated_at
BEFORE UPDATE ON nik_master
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

--------------------------------------------------
-- COMMENTS
--------------------------------------------------

COMMENT ON TABLE nik_master IS 'Master tabel NIK yang diwariskan ketika pensiunan meninggal';
COMMENT ON COLUMN nik_master.id IS 'Primary key UUID';
COMMENT ON COLUMN nik_master.nik IS 'NIK asli dari pensiunan yang tidak berubah ketika diwariskan';

-- =========================================================
-- NIK KEPEMILIKAN TABLE
-- =========================================================
-- Tracks ownership history of each NIK
-- One nik_master can have multiple nik_kepemilikan records over time

CREATE TYPE status_kepemilikan_enum AS ENUM (
    'aktif',
    'non_aktif',
    'meninggal',
    'dicabut'
);

CREATE TABLE nik_kepemilikan (

    -- Primary key
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- Foreign key to nik_master
    nik_id UUID NOT NULL REFERENCES nik_master(id) ON DELETE CASCADE,

    -- Ahli waris (free text for dummy data)
    anggota_id VARCHAR(255),

    ---------------------------------------------------------
    -- DETAIL KEPEMILIKAN
    ---------------------------------------------------------

    hubungan VARCHAR(50), -- istri, suami, anak_1, anak_2, anak_3, dll
    status status_kepemilikan_enum NOT NULL DEFAULT 'aktif',

    tanggal_mulai DATE NOT NULL, -- Tanggal mulai mewarisi NIK
    tanggal_selesai DATE, -- Tanggal selesai mewarisi (jika sudah tidak aktif)

    is_current BOOLEAN DEFAULT true, -- Apakah ini kepemilikan yang sedang berlaku

    --------------------------------------------------
    -- TIMESTAMPS
    --------------------------------------------------

    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc', now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc', now()) NOT NULL
);

--------------------------------------------------
-- INDEXES
--------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_nik_kepemilikan_nik_id
ON nik_kepemilikan(nik_id);

CREATE INDEX IF NOT EXISTS idx_nik_kepemilikan_anggota_id
ON nik_kepemilikan(anggota_id);

CREATE INDEX IF NOT EXISTS idx_nik_kepemilikan_is_current
ON nik_kepemilikan(is_current);

CREATE INDEX IF NOT EXISTS idx_nik_kepemilikan_status
ON nik_kepemilikan(status);

CREATE INDEX IF NOT EXISTS idx_nik_kepemilikan_created_at
ON nik_kepemilikan(created_at DESC);

--------------------------------------------------
-- UPDATED_AT TRIGGER
--------------------------------------------------

CREATE TRIGGER update_nik_kepemilikan_updated_at
BEFORE UPDATE ON nik_kepemilikan
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

--------------------------------------------------
-- COMMENTS
--------------------------------------------------

COMMENT ON TABLE nik_kepemilikan IS 'Riwayat kepemilikan NIK oleh anggota keluarga';
COMMENT ON COLUMN nik_kepemilikan.id IS 'Primary key UUID';
COMMENT ON COLUMN nik_kepemilikan.nik_id IS 'Foreign key ke nik_master';
COMMENT ON COLUMN nik_kepemilikan.anggota_id IS 'Foreign key ke anggota yang mewarisi NIK';
COMMENT ON COLUMN nik_kepemilikan.hubungan IS 'Hubungan dengan pensiunan asli (istri, suami, anak_1, dll)';
COMMENT ON COLUMN nik_kepemilikan.status IS 'Status kepemilikan NIK (aktif, non_aktif, meninggal, dicabut)';
COMMENT ON COLUMN nik_kepemilikan.tanggal_mulai IS 'Tanggal mulai mewarisi NIK';
COMMENT ON COLUMN nik_kepemilikan.tanggal_selesai IS 'Tanggal selesai mewarisi (jika tidak aktif)';
COMMENT ON COLUMN nik_kepemilikan.is_current IS 'Apakah kepemilikan ini sedang berlaku';


-- =====================================================
-- FILE: 009_fix_dana_kematian_data_perubahan.sql
-- =====================================================

-- =====================================================
-- FIX DANA KEMATIAN DATA_PERUBAHAN FIELD
-- =====================================================

-- Add data_perubahan field to dana_kematian table
-- This field is needed by the audit triggers in migration 006
ALTER TABLE dana_kematian
ADD COLUMN IF NOT EXISTS data_perubahan JSONB DEFAULT '{"actor_id": null, "actor_role": null, "actor_nama": null}'::jsonb;

-- Add comment
COMMENT ON COLUMN dana_kematian.data_perubahan IS 'Metadata tentang actor yang melakukan create/update (id, role, nama, catatan)';


-- =====================================================
-- FILE: 010_fix_audit_dana_kematian_actor_id.sql
-- =====================================================

-- =====================================================
-- FIX AUDIT DANA KEMATIAN ACTOR_ID TYPE
-- =====================================================

-- Change actor_id column from UUID to VARCHAR to match trigger logic
-- The trigger stores TEXT from data_perubahan->>'actor_id'

-- Drop existing indexes
DROP INDEX IF EXISTS idx_audit_dakem_actor;

-- Alter column type
ALTER TABLE audit_dana_kematian
ALTER COLUMN actor_id TYPE VARCHAR(255);

-- Recreate index
CREATE INDEX idx_audit_dakem_actor ON audit_dana_kematian(actor_id);

-- Also fix riwayat_proses_dakem table if needed
ALTER TABLE riwayat_proses_dakem
ALTER COLUMN actor_id TYPE VARCHAR(255);

-- Add comments
COMMENT ON COLUMN audit_dana_kematian.actor_id IS 'ID actor yang melakukan aksi (disimpan sebagai text untuk fleksibilitas)';
COMMENT ON COLUMN riwayat_proses_dakem.actor_id IS 'ID actor yang melakukan perubahan status (disimpan sebagai text untuk fleksibilitas)';


-- =====================================================
-- FILE: 011_enhance_dana_kematian_complete_workflow.sql
-- =====================================================

-- =====================================================
-- ENHANCE DANA_KEMATIAN TABLE FOR COMPLETE WORKFLOW
-- Based on Business Process Document v2.0
-- =====================================================

-- =====================================================
-- ADD NEW FIELDS TO EXISTING dana_kematian TABLE
-- =====================================================

ALTER TABLE dana_kematian
-- Timeline fields (Waktu-0 to Waktu-7)
ADD COLUMN IF NOT EXISTS waktu_0 TIMESTAMP,
ADD COLUMN IF NOT EXISTS waktu_1 TIMESTAMP,
ADD COLUMN IF NOT EXISTS waktu_2 TIMESTAMP,
ADD COLUMN IF NOT EXISTS waktu_3 TIMESTAMP,
ADD COLUMN IF NOT EXISTS waktu_4 TIMESTAMP,
ADD COLUMN IF NOT EXISTS waktu_5 TIMESTAMP,
ADD COLUMN IF NOT EXISTS waktu_6 TIMESTAMP,
ADD COLUMN IF NOT EXISTS waktu_7 TIMESTAMP,

-- Additional tracking fields
ADD COLUMN IF NOT EXISTS tanggal_transfer_dana TIMESTAMP,
ADD COLUMN IF NOT EXISTS tanggal_laporan_lengkap TIMESTAMP,
ADD COLUMN IF NOT EXISTS tanggal_penyaluran_actual TIMESTAMP,

-- Communication tracking (Phase B: Active Validation)
ADD COLUMN IF NOT EXISTS komunikasi_status VARCHAR(50) DEFAULT 'pending' CHECK (komunikasi_status IN ('pending', 'in_progress', 'completed', 'failed')),
ADD COLUMN IF NOT EXISTS komunikasi_catatan TEXT,
ADD COLUMN IF NOT EXISTS komunikasi_terakhir TIMESTAMP,

-- Document validation flags
ADD COLUMN IF NOT EXISTS dokumen_surat_kematian_verified BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS dokumen_sk_pensiun_verified BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS dokumen_surat_pernyataan_verified BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS dokumen_kartu_keluarga_verified BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS dokumen_ktp_ahli_waris_verified BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS dokumen_surat_nikah_verified BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS dokumen_buku_rekening_verified BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS dokumen_surat_kuasa_verified BOOLEAN DEFAULT FALSE,

-- Reporting documents (Berkas-3 to Berkas-7)
ADD COLUMN IF NOT EXISTS file_berita_acara TEXT,
ADD COLUMN IF NOT EXISTS file_laporan_keuangan TEXT,
ADD COLUMN IF NOT EXISTS file_laporan_feedback TEXT,
ADD COLUMN IF NOT EXISTS file_bukti_penyerahan TEXT,
ADD COLUMN IF NOT EXISTS file_dokumen_pendukung TEXT,

-- Additional document storage fields
ADD COLUMN IF NOT EXISTS file_buku_rekening TEXT,
ADD COLUMN IF NOT EXISTS file_surat_kuasa TEXT,

-- Validation flags
ADD COLUMN IF NOT EXISTS is_validated_pc BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS is_validated_pp BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS is_approved BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS is_funds_transferred BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS is_delivered BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS is_reported BOOLEAN DEFAULT FALSE,

-- Rejection handling
ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
ADD COLUMN IF NOT EXISTS rejection_category VARCHAR(50) CHECK (rejection_category IN ('document', 'eligibility', 'fraud', 'timeout', 'other')),
ADD COLUMN IF NOT EXISTS can_resubmit BOOLEAN DEFAULT TRUE,
ADD COLUMN IF NOT EXISTS resubmission_deadline TIMESTAMP,

-- Performance tracking
ADD COLUMN IF NOT EXISTS total_processing_days INTEGER,
ADD COLUMN IF NOT EXISTS overdue_days INTEGER,
ADD COLUMN IF NOT EXISTS sla_status VARCHAR(20) DEFAULT 'on_track' CHECK (sla_status IN ('on_track', 'at_risk', 'overdue')),

-- Additional delivery and financial details
ADD COLUMN IF NOT EXISTS metode_penyaluran_actual VARCHAR(50) CHECK (metode_penyaluran_actual IN ('cash', 'transfer')),
ADD COLUMN IF NOT EXISTS penerima_dana VARCHAR(200),
ADD COLUMN IF NOT EXISTS cabang_petugas_penyerah VARCHAR(255),

-- Heir contact information
ADD COLUMN IF NOT EXISTS nik_ahli_waris VARCHAR(25),
ADD COLUMN IF NOT EXISTS no_hp_ahli_waris VARCHAR(20),
ADD COLUMN IF NOT EXISTS alamat_ahli_waris TEXT;

-- =====================================================
-- UPDATE STATUS_PROSES ENUM TO INCLUDE NEW STATUSES
-- =====================================================

-- Drop the existing enum and recreate with new values
DO $$
BEGIN
    -- Check if the new status values exist, if not add them
    IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'pending_dokumen' AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'status_proses_dakem_enum')) THEN
        ALTER TYPE status_proses_dakem_enum ADD VALUE 'pending_dokumen';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'verified' AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'status_proses_dakem_enum')) THEN
        ALTER TYPE status_proses_dakem_enum ADD VALUE 'verified';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'ditolak' AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'status_proses_dakem_enum')) THEN
        ALTER TYPE status_proses_dakem_enum ADD VALUE 'ditolak';
    END IF;
END $$;

-- =====================================================
-- CREATE INDEXES FOR PERFORMANCE
-- =====================================================

-- Timeline indexes
CREATE INDEX IF NOT EXISTS idx_dana_kematian_waktu_0 ON dana_kematian(waktu_0) WHERE waktu_0 IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_dana_kematian_waktu_1 ON dana_kematian(waktu_1) WHERE waktu_1 IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_dana_kematian_waktu_2 ON dana_kematian(waktu_2) WHERE waktu_2 IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_dana_kematian_waktu_3 ON dana_kematian(waktu_3) WHERE waktu_3 IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_dana_kematian_waktu_4 ON dana_kematian(waktu_4) WHERE waktu_4 IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_dana_kematian_waktu_5 ON dana_kematian(waktu_5) WHERE waktu_5 IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_dana_kematian_waktu_6 ON dana_kematian(waktu_6) WHERE waktu_6 IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_dana_kematian_waktu_7 ON dana_kematian(waktu_7) WHERE waktu_7 IS NOT NULL;

-- Communication tracking index
CREATE INDEX IF NOT EXISTS idx_dana_kematian_komunikasi_status ON dana_kematian(komunikasi_status);

-- Performance tracking indexes
CREATE INDEX IF NOT EXISTS idx_dana_kematian_sla_status ON dana_kematian(sla_status);
CREATE INDEX IF NOT EXISTS idx_dana_kematian_is_validated_pc ON dana_kematian(is_validated_pc);
CREATE INDEX IF NOT EXISTS idx_dana_kematian_is_validated_pp ON dana_kematian(is_validated_pp);

-- Rejection handling index
CREATE INDEX IF NOT EXISTS idx_dana_kematian_can_resubmit ON dana_kematian(can_resubmit) WHERE can_resubmit = TRUE;

-- =====================================================
-- POPULATE EXISTING RECORDS WITH DEFAULT VALUES
-- =====================================================

-- Set waktu_0 from tanggal_lapor_keluarga for existing records
UPDATE dana_kematian
SET waktu_0 = tanggal_lapor_keluarga
WHERE waktu_0 IS NULL AND tanggal_lapor_keluarga IS NOT NULL;

-- Set waktu_2 from cabang_tanggal_kirim_ke_pusat for existing records
UPDATE dana_kematian
SET waktu_2 = cabang_tanggal_kirim_ke_pusat
WHERE waktu_2 IS NULL AND cabang_tanggal_kirim_ke_pusat IS NOT NULL;

-- Set waktu_3 from pusat_tanggal_validasi for existing records
UPDATE dana_kematian
SET waktu_3 = pusat_tanggal_validasi
WHERE waktu_3 IS NULL AND pusat_tanggal_validasi IS NOT NULL;

-- Set waktu_4 from pusat_tanggal_selesai for existing records
UPDATE dana_kematian
SET waktu_4 = pusat_tanggal_selesai
WHERE waktu_4 IS NULL AND pusat_tanggal_selesai IS NOT NULL;

-- Set communication status based on existing status
UPDATE dana_kematian
SET komunikasi_status = 'completed'
WHERE komunikasi_status = 'pending'
AND status_proses IN ('proses_pusat', 'selesai');

-- =====================================================
-- CREATE VIEWS FOR REPORTING
-- =====================================================

-- Complete Timeline View
CREATE OR REPLACE VIEW v_dakem_timeline AS
SELECT
  dk.id,
  dk.nama_anggota,
  dk.status_proses,
  dk.waktu_0 AS "death_report",
  dk.waktu_1 AS "initial_docs",
  dk.waktu_2 AS "final_docs",
  dk.waktu_3 AS "pp_validated",
  dk.waktu_4 AS "processing_complete",
  dk.waktu_5 AS "funds_transferred",
  dk.waktu_6 AS "delivered",
  dk.waktu_7 AS "reported",
  EXTRACT(DAY FROM (COALESCE(dk.waktu_7, NOW()) - dk.waktu_0)) AS "total_days",
  dk.sla_status,
  dk.komunikasi_status
FROM dana_kematian dk
WHERE dk.deleted_at IS NULL;

-- Performance Dashboard View
CREATE OR REPLACE VIEW v_dakem_performance AS
SELECT
  dk.status_proses,
  COUNT(*) AS total_cases,
  AVG(EXTRACT(DAY FROM (COALESCE(dk.waktu_7, NOW()) - dk.waktu_0))) AS avg_processing_days,
  SUM(CASE WHEN dk.sla_status = 'overdue' THEN 1 ELSE 0 END) AS overdue_cases,
  SUM(CASE WHEN dk.sla_status = 'on_track' THEN 1 ELSE 0 END) AS on_track_cases,
  SUM(CASE WHEN dk.komunikasi_status = 'completed' THEN 1 ELSE 0 END) AS communication_completed
FROM dana_kematian dk
WHERE dk.deleted_at IS NULL
GROUP BY dk.status_proses;

-- Financial Reconciliation View
CREATE OR REPLACE VIEW v_dakem_reconciliation AS
SELECT
  dk.id,
  dk.nama_anggota,
  dk.besaran_dana_kematian AS "benefit_amount",
  dk.metode_penyaluran AS "transfer_method_to_pc",
  dk.metode_penyaluran_actual AS "delivery_method_to_heir",
  dk.tanggal_transfer_dana AS "transfer_date",
  dk.tanggal_penyaluran_actual AS "delivery_date",
  dk.cabang_asal_melapor AS "branch",
  dk.file_laporan_keuangan AS "financial_report_url"
FROM dana_kematian dk
WHERE dk.status_proses = 'selesai'
AND dk.deleted_at IS NULL;

-- =====================================================
-- CREATE TRIGGER FOR AUTOMATIC TIMESTAMP UPDATES
-- =====================================================

-- Function to update communication timestamp
CREATE OR REPLACE FUNCTION update_komunikasi_terakhir()
RETURNS TRIGGER AS $$
BEGIN
  NEW.komunikasi_terakhir = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to automatically update communication timestamp
CREATE TRIGGER trg_update_komunikasi_terakhir
BEFORE UPDATE OF komunikasi_status, komunikasi_catatan
ON dana_kematian
FOR EACH ROW
WHEN (NEW.komunikasi_status IS DISTINCT FROM OLD.komunikasi_status OR NEW.komunikasi_catatan IS DISTINCT FROM OLD.komunikasi_catatan)
EXECUTE FUNCTION update_komunikasi_terakhir();

-- =====================================================
-- CREATE FUNCTION TO CALCULATE PROCESSING TIME
-- =====================================================

CREATE OR REPLACE FUNCTION calculate_total_processing_days()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.waktu_0 IS NOT NULL AND NEW.waktu_7 IS NOT NULL THEN
    NEW.total_processing_days = EXTRACT(DAY FROM (NEW.waktu_7 - NEW.waktu_0));
  ELSIF NEW.waktu_0 IS NOT NULL THEN
    NEW.total_processing_days = EXTRACT(DAY FROM (NOW() - NEW.waktu_0));
  END IF;

  -- Update SLA status based on processing time
  IF NEW.total_processing_days IS NOT NULL THEN
    IF NEW.total_processing_days > 80 THEN
      NEW.sla_status = 'overdue';
      NEW.overdue_days = NEW.total_processing_days - 80;
    ELSIF NEW.total_processing_days > 60 THEN
      NEW.sla_status = 'at_risk';
    ELSE
      NEW.sla_status = 'on_track';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to automatically calculate processing time
CREATE TRIGGER trg_calculate_processing_days
BEFORE INSERT OR UPDATE OF waktu_0, waktu_7
ON dana_kematian
FOR EACH ROW
EXECUTE FUNCTION calculate_total_processing_days();

-- =====================================================
-- CREATE FUNCTION TO VALIDATE TIMELINE SEQUENCE
-- =====================================================

CREATE OR REPLACE FUNCTION validate_timeline_sequence()
RETURNS TRIGGER AS $$
BEGIN
  -- Ensure Waktu-1 is after Waktu-0
  IF NEW.waktu_1 IS NOT NULL AND NEW.waktu_0 IS NOT NULL THEN
    IF NEW.waktu_1 < NEW.waktu_0 THEN
      RAISE EXCEPTION 'Waktu-1 cannot be before Waktu-0';
    END IF;
  END IF;

  -- Ensure Waktu-2 is after Waktu-1
  IF NEW.waktu_2 IS NOT NULL AND NEW.waktu_1 IS NOT NULL THEN
    IF NEW.waktu_2 < NEW.waktu_1 THEN
      RAISE EXCEPTION 'Waktu-2 cannot be before Waktu-1';
    END IF;
  END IF;

  -- Ensure Waktu-3 is after Waktu-2
  IF NEW.waktu_3 IS NOT NULL AND NEW.waktu_2 IS NOT NULL THEN
    IF NEW.waktu_3 < NEW.waktu_2 THEN
      RAISE EXCEPTION 'Waktu-3 cannot be before Waktu-2';
    END IF;
  END IF;

  -- Ensure Waktu-4 is after Waktu-3
  IF NEW.waktu_4 IS NOT NULL AND NEW.waktu_3 IS NOT NULL THEN
    IF NEW.waktu_4 < NEW.waktu_3 THEN
      RAISE EXCEPTION 'Waktu-4 cannot be before Waktu-3';
    END IF;
  END IF;

  -- Ensure Waktu-5 is after Waktu-4
  IF NEW.waktu_5 IS NOT NULL AND NEW.waktu_4 IS NOT NULL THEN
    IF NEW.waktu_5 < NEW.waktu_4 THEN
      RAISE EXCEPTION 'Waktu-5 cannot be before Waktu-4';
    END IF;
  END IF;

  -- Ensure Waktu-6 is after Waktu-5
  IF NEW.waktu_6 IS NOT NULL AND NEW.waktu_5 IS NOT NULL THEN
    IF NEW.waktu_6 < NEW.waktu_5 THEN
      RAISE EXCEPTION 'Waktu-6 cannot be before Waktu-5';
    END IF;
  END IF;

  -- Ensure Waktu-7 is after Waktu-6
  IF NEW.waktu_7 IS NOT NULL AND NEW.waktu_6 IS NOT NULL THEN
    IF NEW.waktu_7 < NEW.waktu_6 THEN
      RAISE EXCEPTION 'Waktu-7 cannot be before Waktu-6';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to validate timeline sequence
CREATE TRIGGER trg_validate_timeline_sequence
BEFORE INSERT OR UPDATE OF waktu_0, waktu_1, waktu_2, waktu_3, waktu_4, waktu_5, waktu_6, waktu_7
ON dana_kematian
FOR EACH ROW
EXECUTE FUNCTION validate_timeline_sequence();

-- =====================================================
-- ADD COMMENTS FOR DOCUMENTATION
-- =====================================================

COMMENT ON COLUMN dana_kematian.waktu_0 IS 'Waktu-0: Death event and initial report timestamp';
COMMENT ON COLUMN dana_kematian.waktu_1 IS 'Waktu-1: Initial document receipt from heir';
COMMENT ON COLUMN dana_kematian.waktu_2 IS 'Waktu-2: Final document submission to PP';
COMMENT ON COLUMN dana_kematian.waktu_3 IS 'Waktu-3: PP validation completion';
COMMENT ON COLUMN dana_kematian.waktu_4 IS 'Waktu-4: PP processing completion (approval + finance coordination)';
COMMENT ON COLUMN dana_kematian.waktu_5 IS 'Waktu-5: Fund transfer from PP to PC completed';
COMMENT ON COLUMN dana_kematian.waktu_6 IS 'Waktu-6: Fund delivery to heir by PC';
COMMENT ON COLUMN dana_kematian.waktu_7 IS 'Waktu-7: All reports submitted and acknowledged';

COMMENT ON COLUMN dana_kematian.komunikasi_status IS 'Communication status with heir (pending, in_progress, completed, failed)';
COMMENT ON COLUMN dana_kematian.komunikasi_catatan IS 'Notes from communication with heir/family';
COMMENT ON COLUMN dana_kematian.komunikasi_terakhir IS 'Timestamp of last communication attempt';

COMMENT ON COLUMN dana_kematian.is_validated_pc IS 'PC validation completed flag';
COMMENT ON COLUMN dana_kematian.is_validated_pp IS 'PP validation completed flag';
COMMENT ON COLUMN dana_kematian.is_approved IS 'Management approval obtained flag';
COMMENT ON COLUMN dana_kematian.is_funds_transferred IS 'Fund transfer to PC completed flag';
COMMENT ON COLUMN dana_kematian.is_delivered IS 'Fund delivery to heir completed flag';
COMMENT ON COLUMN dana_kematian.is_reported IS 'All reports submitted flag';

COMMENT ON COLUMN dana_kematian.file_berita_acara IS 'Berkas-3: Handover report document URL';
COMMENT ON COLUMN dana_kematian.file_laporan_keuangan IS 'Berkas-4: Financial report document URL';
COMMENT ON COLUMN dana_kematian.file_laporan_feedback IS 'Berkas-5: Feedback report document URL';
COMMENT ON COLUMN dana_kematian.file_bukti_penyerahan IS 'Berkas-6: Delivery receipt document URL';
COMMENT ON COLUMN dana_kematian.file_dokumen_pendukung IS 'Berkas-7: Supporting documents package URL';

COMMENT ON COLUMN dana_kematian.rejection_category IS 'Category of rejection: document, eligibility, fraud, timeout, other';
COMMENT ON COLUMN dana_kematian.can_resubmit IS 'Flag indicating if claim can be resubmitted after rejection';
COMMENT ON COLUMN dana_kematian.resubmission_deadline IS 'Deadline for resubmission if rejected temporarily';

COMMENT ON COLUMN dana_kematian.sla_status IS 'SLA compliance status: on_track, at_risk, overdue';
COMMENT ON COLUMN dana_kematian.total_processing_days IS 'Total processing days from Waktu-0 to Waktu-7';
COMMENT ON COLUMN dana_kematian.overdue_days IS 'Number of days beyond SLA threshold';

-- =====================================================
-- END OF MIGRATION
-- =====================================================


-- =====================================================
-- FILE: 011_fix_audit_trigger_typo.sql
-- =====================================================

-- =====================================================
-- FIX AUDIT TRIGGER TYPO AND LOGIC
-- =====================================================

-- Drop the old trigger and function
DROP TRIGGER IF EXISTS trg_audit_dana_kematian ON dana_kematian;
DROP FUNCTION IF EXISTS audit_dana_kematian_changes();

-- Recreate the function with fixes
CREATE OR REPLACE FUNCTION audit_dana_kematian_changes()
RETURNS TRIGGER AS $$
BEGIN
    IF (TG_OP = 'INSERT') THEN
        INSERT INTO audit_dana_kematian (
            dana_kematian_id,
            action,
            actor_id,
            actor_role,
            actor_nama,
            new_data,
            changes
        )
        VALUES (
            NEW.id,
            'create',
            COALESCE((NEW.data_perubahan->>'actor_id')::text, 'system'),
            COALESCE(NEW.data_perubahan->>'actor_role', 'system'),
            COALESCE(NEW.data_perubahan->>'actor_nama', 'System'),
            row_to_json(NEW),
            jsonb_build_object('created', NEW)
        );
        RETURN NEW;
    ELSIF (TG_OP = 'UPDATE') THEN
        -- Only log if significant fields changed
        IF (OLD.status_proses IS DISTINCT FROM NEW.status_proses OR
            OLD.besaran_dana_kematian IS DISTINCT FROM NEW.besaran_dana_kematian OR
            OLD.nama_ahli_waris IS DISTINCT FROM NEW.nama_ahli_waris) THEN

            INSERT INTO audit_dana_kematian (
                dana_kematian_id,
                action,
                actor_id,
                actor_role,
                actor_nama,
                old_data,
                new_data,
                changes
            )
            VALUES (
                NEW.id,
                CASE
                    WHEN OLD.status_proses IS DISTINCT FROM NEW.status_proses THEN 'transition'
                    WHEN OLD.besaran_dana_kematian IS DISTINCT FROM NEW.besaran_dana_kematian THEN 'calculate'
                    ELSE 'update'
                END,
                COALESCE((NEW.data_perubahan->>'actor_id')::text, 'system'),
                COALESCE(NEW.data_perubahan->>'actor_role', 'system'),
                COALESCE(NEW.data_perubahan->>'actor_nama', 'System'),
                row_to_json(OLD),
                row_to_json(NEW),
                jsonb_build_object(
                    'status_proses', array[OLD.status_proses, NEW.status_proses],
                    'besaran_dana', array[OLD.besaran_dana_kematian, NEW.besaran_dana_kematian]
                )
            );
        END IF;
        RETURN NEW;
    ELSIF (TG_OP = 'DELETE') THEN
        INSERT INTO audit_dana_kematian (
            dana_kematian_id,
            action,
            actor_id,
            actor_role,
            actor_nama,
            old_data,
            changes
        )
        VALUES (
            OLD.id,
            'delete',
            'system',
            'system',
            'System',
            row_to_json(OLD),
            jsonb_build_object('deleted', OLD.deleted_at)
        );
        RETURN OLD;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Recreate the trigger
CREATE TRIGGER trg_audit_dana_kematian
AFTER INSERT OR UPDATE OR DELETE ON dana_kematian
FOR EACH ROW
EXECUTE FUNCTION audit_dana_kematian_changes();


-- =====================================================
-- FILE: 012_fix_log_trigger_nullable.sql
-- =====================================================

-- =====================================================
-- FIX LOG DANA KEMATIAN TRANSITION FUNCTION
-- =====================================================

-- Drop the old trigger
DROP TRIGGER IF EXISTS trg_log_status_change ON dana_kematian;

-- Recreate the function with better NULL handling
CREATE OR REPLACE FUNCTION log_dana_kematian_transition()
RETURNS TRIGGER AS $$
DECLARE
    actor_data JSONB;
BEGIN
    -- Extract actor information from new data, default to empty object if NULL
    actor_data := COALESCE(NEW.data_perubahan, '{}'::jsonb);

    -- Create history entry with proper NULL handling
    INSERT INTO riwayat_proses_dakem (
        dana_kematian_id,
        status_dari,
        status_ke,
        actor_id,
        actor_role,
        actor_nama,
        actor_cabang,
        catatan,
        data_perubahan
    )
    VALUES (
        NEW.id,
        OLD.status_proses,
        NEW.status_proses,
        COALESCE((actor_data->>'actor_id')::text, 'system'),
        COALESCE(actor_data->>'actor_role', 'system'),
        COALESCE(actor_data->>'actor_nama', 'System'),
        actor_data->>'actor_cabang',
        actor_data->>'catatan',
        NEW.data_perubahan
    );

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Recreate trigger for status changes
CREATE TRIGGER trg_log_status_change
AFTER UPDATE OF status_proses ON dana_kematian
FOR EACH ROW
WHEN (OLD.status_proses IS DISTINCT FROM NEW.status_proses)
EXECUTE FUNCTION log_dana_kematian_transition();


-- =====================================================
-- FILE: 013_create_dana_kematian_roles_permissions.sql
-- =====================================================

-- ============================================
-- Dana Kematian Roles and Permissions Setup
-- ============================================

-- This migration creates the necessary roles and permissions
-- for the Dana Kematian (Death Benefit) system RBAC

-- ============================================
-- 1. CREATE DANA KEMATIAN PERMISSIONS
-- ============================================

-- PC (Pengurus Cabang) permissions
INSERT INTO "UserPermission" (id, slug, name, description, "createdAt")
VALUES
  -- PC permissions
  (gen_random_uuid(), 'dana_kematian_pc_create', 'PC Create', 'Create new Dana Kematian applications at PC level', NOW()),
  (gen_random_uuid(), 'dana_kematian_pc_edit', 'PC Edit', 'Edit Dana Kematian applications at PC level', NOW()),
  (gen_random_uuid(), 'dana_kematian_pc_delete', 'PC Delete', 'Delete Dana Kematian applications at PC level', NOW()),
  (gen_random_uuid(), 'dana_kematian_pc_view', 'PC View', 'View Dana Kematian applications at PC level', NOW()),
  (gen_random_uuid(), 'dana_kematian_pc_submit_to_pp', 'PC Submit to PP', 'Submit validated applications to PP (Pusat)', NOW()),
  (gen_random_uuid(), 'dana_kematian_pc_validate_family', 'PC Validate Family', 'Validate family and heir information', NOW()),
  (gen_random_uuid(), 'dana_kematian_pc_communicate_heir', 'PC Communicate Heir', 'Communicate with heirs regarding their claims', NOW()),
  (gen_random_uuid(), 'dana_kematian_pc_deliver_funds', 'PC Deliver Funds', 'Deliver funds to heirs', NOW()),
  (gen_random_uuid(), 'dana_kematian_pc_create_reports', 'PC Create Reports', 'Create reports for fund delivery', NOW()),

  -- PP (Pengurus Pusat) permissions
  (gen_random_uuid(), 'dana_kematian_pp_view_all', 'PP View All', 'View all Dana Kematian applications at PP level', NOW()),
  (gen_random_uuid(), 'dana_kematian_pp_verify_documents', 'PP Verify Documents', 'Verify submitted documents', NOW()),
  (gen_random_uuid(), 'dana_kematian_pp_verify_eligibility', 'PP Verify Eligibility', 'Verify eligibility requirements', NOW()),
  (gen_random_uuid(), 'dana_kematian_pp_calculate_benefit', 'PP Calculate Benefit', 'Calculate benefit amounts', NOW()),
  (gen_random_uuid(), 'dana_kematian_pp_approve_claim', 'PP Approve Claim', 'Approve Dana Kematian claims', NOW()),
  (gen_random_uuid(), 'dana_kematian_pp_reject_claim', 'PP Reject Claim', 'Reject Dana Kematian claims', NOW()),
  (gen_random_uuid(), 'dana_kematian_pp_return_claim', 'PP Return Claim', 'Return claims to PC for corrections', NOW()),
  (gen_random_uuid(), 'dana_kematian_pp_process_funds', 'PP Process Funds', 'Process fund transfers', NOW()),

  -- Admin permissions
  (gen_random_uuid(), 'dana_kematian_admin_full_access', 'Admin Full Access', 'Full access to all Dana Kematian features', NOW())
ON CONFLICT (slug) DO NOTHING;

-- ============================================
-- 2. CREATE DANA KEMATIAN ROLES
-- ============================================

-- Create Ketua I role
INSERT INTO "UserRole" (id, slug, name, description, "isProtected", "isDefault", "createdAt")
VALUES (
  gen_random_uuid(),
  'ketua_i',
  'Ketua I',
  'Pimpinan Pusat - Level 1, full access ke verifikasi PP',
  true,
  false,
  NOW()
)
ON CONFLICT (slug) DO NOTHING;

-- Create Ketua II role
INSERT INTO "UserRole" (id, slug, name, description, "isProtected", "isDefault", "createdAt")
VALUES (
  gen_random_uuid(),
  'ketua_ii',
  'Ketua II',
  'Pimpinan Pusat - Level 2, dapat verifikasi tapi butuh approval Ketua I untuk amounts > Rp 100 juta',
  true,
  false,
  NOW()
)
ON CONFLICT (slug) DO NOTHING;

-- Create PC Staff role
INSERT INTO "UserRole" (id, slug, name, description, "isProtected", "isDefault", "createdAt")
VALUES (
  gen_random_uuid(),
  'pc_staff',
  'Staff PC',
  'Staff Pengurus Cabang, dapat mengelola pengajuan di tingkat cabang',
  true,
  false,
  NOW()
)
ON CONFLICT (slug) DO NOTHING;

-- Create PC Kepala role
INSERT INTO "UserRole" (id, slug, name, description, "isProtected", "isDefault", "createdAt")
VALUES (
  gen_random_uuid(),
  'pc_kepala',
  'Kepala PC',
  'Kepala Pengurus Cabang, sama dengan staff PC plus bisa delete',
  true,
  false,
  NOW()
)
ON CONFLICT (slug) DO NOTHING;

-- ============================================
-- 3. ASSIGN PERMISSIONS TO ROLES
-- ============================================

-- Ketua I permissions (full PP access)
INSERT INTO "UserRolePermission" (id, "roleId", "permissionId", "assignedAt")
SELECT
  gen_random_uuid(),
  COALESCE((SELECT id FROM "UserRole" WHERE slug = 'ketua-1'), (SELECT id FROM "UserRole" WHERE slug = 'ketua_i')),
  id,
  NOW()
FROM "UserPermission"
WHERE slug IN (
  'dana_kematian_pp_view_all',
  'dana_kematian_pp_verify_documents',
  'dana_kematian_pp_verify_eligibility',
  'dana_kematian_pp_calculate_benefit',
  'dana_kematian_pp_approve_claim',
  'dana_kematian_pp_reject_claim',
  'dana_kematian_pp_return_claim',
  'dana_kematian_pp_process_funds'
)
ON CONFLICT DO NOTHING;

-- Ketua II permissions (limited PP access)
INSERT INTO "UserRolePermission" (id, "roleId", "permissionId", "assignedAt")
SELECT
  gen_random_uuid(),
  COALESCE((SELECT id FROM "UserRole" WHERE slug = 'ketua-2'), (SELECT id FROM "UserRole" WHERE slug = 'ketua_ii')),
  id,
  NOW()
FROM "UserPermission"
WHERE slug IN (
  'dana_kematian_pp_view_all',
  'dana_kematian_pp_verify_documents',
  'dana_kematian_pp_verify_eligibility',
  'dana_kematian_pp_calculate_benefit',
  'dana_kematian_pp_approve_claim',
  'dana_kematian_pp_return_claim'
)
ON CONFLICT DO NOTHING;

-- PC Staff permissions
INSERT INTO "UserRolePermission" (id, "roleId", "permissionId", "assignedAt")
SELECT
  gen_random_uuid(),
  (SELECT id FROM "UserRole" WHERE slug = 'pc_staff'),
  id,
  NOW()
FROM "UserPermission"
WHERE slug IN (
  'dana_kematian_pc_view',
  'dana_kematian_pc_create',
  'dana_kematian_pc_edit',
  'dana_kematian_pc_validate_family',
  'dana_kematian_pc_communicate_heir',
  'dana_kematian_pc_submit_to_pp',
  'dana_kematian_pc_deliver_funds',
  'dana_kematian_pc_create_reports'
)
ON CONFLICT DO NOTHING;

-- PC Kepala permissions (same as staff + delete)
INSERT INTO "UserRolePermission" (id, "roleId", "permissionId", "assignedAt")
SELECT
  gen_random_uuid(),
  (SELECT id FROM "UserRole" WHERE slug = 'pc_kepala'),
  id,
  NOW()
FROM "UserPermission"
WHERE slug IN (
  'dana_kematian_pc_view',
  'dana_kematian_pc_create',
  'dana_kematian_pc_edit',
  'dana_kematian_pc_delete',
  'dana_kematian_pc_validate_family',
  'dana_kematian_pc_communicate_heir',
  'dana_kematian_pc_submit_to_pp',
  'dana_kematian_pc_deliver_funds',
  'dana_kematian_pc_create_reports'
)
ON CONFLICT DO NOTHING;

-- ============================================
-- 4. UPDATE EXISTING USERS IF NEEDED
-- ============================================

-- Note: This section is commented out to avoid accidentally modifying existing users.
-- Uncomment and modify if you need to update existing users to new roles.

-- UPDATE "User"
-- SET "roleId" = (SELECT id FROM "UserRole" WHERE slug = 'ketua_i')
-- WHERE email = 'ketua1@example.com';

-- ============================================
-- 5. VERIFICATION QUERIES
-- ============================================

-- Verify permissions were created
-- SELECT slug, name FROM "UserPermission" WHERE slug LIKE 'dana_kematian_%' ORDER BY slug;

-- Verify roles were created
-- SELECT slug, name, description FROM "UserRole" WHERE slug IN ('ketua_i', 'ketua_ii', 'pc_staff', 'pc_kepala') ORDER BY slug;

-- Verify role permissions
-- SELECT
--   r.slug as role_slug,
--   r.name as role_name,
--   p.slug as permission_slug,
--   p.name as permission_name
-- FROM "UserRole" r
-- JOIN "UserRolePermission" urp ON r.id = urp."roleId"
-- JOIN "UserPermission" p ON urp."permissionId" = p.id
-- WHERE r.slug IN ('ketua_i', 'ketua_ii', 'pc_staff', 'pc_kepala')
-- ORDER BY r.slug, p.slug;

-- ============================================
-- END OF MIGRATION
-- ============================================


-- =====================================================
-- FILE: 014_add_anggota_enhancements.sql
-- =====================================================

-- Migration: Add anggota enhancements
-- 1. urutan_keluarga INT for istri/anak ordering (sequence number, NOT enum values)
-- 2. foto_anggota TEXT for member photo (Supabase Storage URL)
-- 3. master_cabang table (single source of truth for branch data)
-- 4. nik_kepemilikan: proper FKs to anggota (heir_anggota_id, source_anggota_id)

-- =========================================================
-- 1. ANGGOTA: urutan_keluarga + foto_anggota
-- =========================================================

-- Sequence number for istri/suami/anak (Istri 1, Anak 2, etc.)
-- Kept as INT (nullable) instead of enum values to remain extensible
-- and to avoid modifying status_anggota_enum which is shared with dana_kematian
ALTER TABLE anggota
  ADD COLUMN IF NOT EXISTS urutan_keluarga INT;

-- Member photo URL (Supabase Storage)
ALTER TABLE anggota
  ADD COLUMN IF NOT EXISTS foto_anggota TEXT;

CREATE INDEX IF NOT EXISTS idx_anggota_urutan_keluarga
  ON anggota(urutan_keluarga);

COMMENT ON COLUMN anggota.urutan_keluarga IS
  'Nomor urut keluarga untuk status istri/suami/anak (contoh: Istri 1 = urutan 1, Anak 2 = urutan 2). Nullable for non-family statuses.';
COMMENT ON COLUMN anggota.foto_anggota IS
  'URL foto anggota yang disimpan di Supabase Storage bucket anggota/foto-anggota';

-- =========================================================
-- 2. MASTER CABANG TABLE
-- =========================================================
-- Single source of truth for branch data.
-- anggota.kode_cabang references this table's kode_cabang (denormalized).
-- Anggota stores cached copies of nama_cabang/kelas/area values for historical integrity.

CREATE TABLE IF NOT EXISTS master_cabang (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  kode_cabang VARCHAR(20) NOT NULL UNIQUE,
  nama_cabang VARCHAR(120) NOT NULL,
  kelas_cabang VARCHAR(50),
  area_regional VARCHAR(50),
  area_witel VARCHAR(50),

  is_active BOOLEAN DEFAULT true,

  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc', now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc', now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_master_cabang_kode_cabang
  ON master_cabang(kode_cabang);

CREATE INDEX IF NOT EXISTS idx_master_cabang_nama_cabang
  ON master_cabang(nama_cabang);

CREATE INDEX IF NOT EXISTS idx_master_cabang_area_regional
  ON master_cabang(area_regional);

CREATE INDEX IF NOT EXISTS idx_master_cabang_area_witel
  ON master_cabang(area_witel);

CREATE TRIGGER update_master_cabang_updated_at
  BEFORE UPDATE ON master_cabang
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

COMMENT ON TABLE master_cabang IS 'Master data cabang (single source of truth for branch information)';
COMMENT ON COLUMN master_cabang.kode_cabang IS 'Kode unik cabang, example: BDG001';
COMMENT ON COLUMN master_cabang.nama_cabang IS 'Nama cabang, example: Bandung';
COMMENT ON COLUMN master_cabang.kelas_cabang IS 'Kelas cabang, example: Kelas A';
COMMENT ON COLUMN master_cabang.area_regional IS 'Area regional, example: Jawa Barat';
COMMENT ON COLUMN master_cabang.area_witel IS 'Area witel, example: Bandung';

-- =========================================================
-- 3. NIK KEPEMILIKAN: REAL FK RELATIONSHIPS
-- =========================================================
-- The existing nik_kepemilikan.anggota_id is VARCHAR(255) free text.
-- We add two new nullable FK columns to track the real anggota records:
--   - source_anggota_id: the deceased member who originally owned the NIK
--   - heir_anggota_id:   the actual heir member (the new owner)
-- The old anggota_id column is kept for backward compatibility.

ALTER TABLE nik_kepemilikan
  ADD COLUMN IF NOT EXISTS source_anggota_id UUID REFERENCES anggota(id) ON DELETE SET NULL;

ALTER TABLE nik_kepemilikan
  ADD COLUMN IF NOT EXISTS heir_anggota_id UUID REFERENCES anggota(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_nik_kepemilikan_source_anggota_id
  ON nik_kepemilikan(source_anggota_id);

CREATE INDEX IF NOT EXISTS idx_nik_kepemilikan_heir_anggota_id
  ON nik_kepemilikan(heir_anggota_id);

COMMENT ON COLUMN nik_kepemilikan.source_anggota_id IS
  'Foreign key ke anggota yang meninggal (sumber NIK). Nullable for backward compatibility with old rows.';
COMMENT ON COLUMN nik_kepemilikan.heir_anggota_id IS
  'Foreign key ke anggota ahli waris yang mewarisi NIK. Nullable for backward compatibility.';


-- =====================================================
-- FILE: 015_fix_dana_kematian_enum_drift.sql
-- =====================================================

-- =====================================================
-- MIGRATION 015: Fix Dana Kematian enum drift
-- =====================================================
-- The TypeScript types and frontend state machine use status values
-- 'verified' and 'revisi_pusat', but these were never added to the
-- PostgreSQL enum type. This causes runtime errors when the backend
-- or frontend attempts to set these statuses.
--
-- This migration adds the missing enum values without touching existing data.
-- =====================================================

-- Add missing status values to the Dana Kematian status enum
-- These values are used by the state machine:
--   'verified'      — PP has validated the claim (Waktu-3 → Waktu-4)
--   'revisi_pusat'  — PP rejected documents, cabang must re-upload (Waktu-2)
ALTER TYPE status_proses_dakem_enum ADD VALUE IF NOT EXISTS 'verified';
ALTER TYPE status_proses_dakem_enum ADD VALUE IF NOT EXISTS 'revisi_pusat';

-- Documentation
COMMENT ON TYPE status_proses_dakem_enum IS '
Dana Kematian workflow status enum.

Complete list of valid statuses (must match lib/supabase.ts StatusProsesDakemEnum
and lib/workflow/dana-kematian-state-machine.ts DanaKematianStatus):

  dilaporkan        — Death reported (initial state)
  verifikasi_cabang — PC validation in progress
  pending_dokumen   — Documents incomplete, awaiting re-upload
  revisi_pusat      — PP rejected documents, cabang must re-upload (Waktu-2)
  proses_pusat      — Submitted to PP for validation (Waktu-3)
  verified          — PP validation completed successfully (Waktu-4)
  penyaluran        — Approved, funds being distributed (Waktu-5 → Waktu-6)
  selesai           — Complete, funds delivered and reported (Waktu-7)
  ditolak           — Rejected

Migration 015: Added verified + revisi_pusat to fix enum drift.
';


-- =====================================================
-- FILE: 016_standardize_role_slugs.sql
-- =====================================================

-- =====================================================
-- MIGRATION 016: Standardize role slugs (ketua_i → ketua-1)
-- =====================================================
-- The codebase uses hyphenated slugs (ketua-1, ketua-2) in:
--   - lib/rbac.ts (ROLES constant)
--   - scripts/setup-rbac.ts
--   - scripts/assign-ketua-permissions.ts
--   - scripts/check-rbac-setup.ts
--
-- But migration 013 and scripts/setup-dana-kematian-rbac.ts (before fix)
-- created roles with underscore slugs (ketua_i, ketua_ii).
--
-- This migration renames existing underscore slugs to the canonical
-- hyphen slugs so that all code references resolve correctly.
--
-- SAFE: Uses UPDATE, not DELETE. Preserves role IDs, permissions, and user assignments.
-- Only affects roles that match the old underscore slug pattern.
-- =====================================================

-- Rename ketua_i → ketua-1 (if the underscore version exists and hyphen doesn't)
UPDATE "UserRole"
SET slug = 'ketua-1'
WHERE slug = 'ketua_i'
  AND NOT EXISTS (SELECT 1 FROM "UserRole" WHERE slug = 'ketua-1');

-- Rename ketua_ii → ketua-2 (if the underscore version exists and hyphen doesn't)
UPDATE "UserRole"
SET slug = 'ketua-2'
WHERE slug = 'ketua_ii'
  AND NOT EXISTS (SELECT 1 FROM "UserRole" WHERE slug = 'ketua-2');

-- If BOTH underscore and hyphen versions exist (unlikely but possible),
-- the hyphen version takes precedence. We leave the underscore version as-is
-- to avoid breaking existing references. The administrator should manually
-- merge/duplicate permissions and reassign users.

-- Verification queries (commented out for production):
-- SELECT id, slug, name FROM "UserRole" WHERE slug IN ('ketua_i', 'ketua_ii', 'ketua-1', 'ketua-2') ORDER BY slug;


-- =====================================================
-- FILE: 017_add_kode_cabang_fk.sql
-- =====================================================

-- =====================================================
-- MIGRATION 017: Add FK from anggota.kode_cabang to master_cabang
-- =====================================================
-- The audit found that anggota.kode_cabang is a free VARCHAR with no
-- database-level referential integrity to master_cabang.kode_cabang.
--
-- This migration adds the FK constraint, but ONLY if all existing
-- anggota.kode_cabang values are valid (exist in master_cabang).
--
-- If invalid data is found, the migration RAISES an EXCEPTION and
-- aborts WITHOUT modifying any data. The administrator must clean up
-- the invalid references before re-running this migration.
--
-- The diagnostic query at the bottom shows any invalid records.
-- =====================================================

-- ── SAFETY CHECK: Verify no orphaned kode_cabang references exist ──
DO $$
DECLARE
  invalid_count INTEGER;
BEGIN
  SELECT COUNT(*)
  INTO invalid_count
  FROM anggota a
  LEFT JOIN master_cabang mc ON a.kode_cabang = mc.kode_cabang
  WHERE a.kode_cabang IS NOT NULL
    AND a.deleted_at IS NULL
    AND mc.kode_cabang IS NULL;

  IF invalid_count > 0 THEN
    RAISE EXCEPTION '
      ┌──────────────────────────────────────────────────────────────┐
      │ CANNOT ADD FK: Found % orphaned kode_cabang references       │
      │ in anggota that do not exist in master_cabang.               │
      │                                                              │
      │ Run this diagnostic query to see the invalid records:        │
      │                                                              │
      │   SELECT a.id, a.nik, a.nama_anggota, a.kode_cabang          │
      │   FROM anggota a                                             │
      │   LEFT JOIN master_cabang mc ON a.kode_cabang = mc.kode_cabang │
      │   WHERE a.kode_cabang IS NOT NULL                            │
      │     AND a.kode_cabang != ''''                                  │
      │     AND a.deleted_at IS NULL                                  │
      │     AND mc.kode_cabang IS NULL;                              │
      │                                                              │
      │ Fix the invalid kode_cabang values (either update the        │
      │ anggota record or create the missing master_cabang entry),   │
      │ then re-run this migration.                                  │
      └──────────────────────────────────────────────────────────────┘
    ', invalid_count;
  END IF;
END $$;

-- ── If we reach here, all kode_cabang references are valid ──

-- Add the foreign key constraint
ALTER TABLE anggota
  ADD CONSTRAINT fk_anggota_kode_cabang
  FOREIGN KEY (kode_cabang) REFERENCES master_cabang(kode_cabang)
  ON DELETE SET NULL
  ON UPDATE CASCADE;

COMMENT ON CONSTRAINT fk_anggota_kode_cabang ON anggota IS
  'Foreign key from anggota.kode_cabang to master_cabang.kode_cabang. Added by migration 017.';

-- ── DIAGNOSTIC QUERY (run manually to verify, commented out for production) ──
-- SELECT
--   a.id, a.nik, a.nama_anggota, a.kode_cabang,
--   mc.kode_cabang AS master_exists
-- FROM anggota a
-- LEFT JOIN master_cabang mc ON a.kode_cabang = mc.kode_cabang
-- WHERE a.kode_cabang IS NOT NULL
--   AND a.kode_cabang != ''
--   AND a.deleted_at IS NULL
--   AND mc.kode_cabang IS NULL;


-- =====================================================
-- FILE: 018_create_master_bank.sql
-- =====================================================

-- ============================================
-- Phase 2: Master Bank Table Creation
-- ============================================
-- Creates a master table for bank data to eliminate free-text `nama_bank` field
-- in the anggota table and ensure data consistency.

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =========================================================
-- 1. CREATE MASTER BANK TABLE
-- =========================================================

CREATE TABLE IF NOT EXISTS master_bank (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  kode_bank VARCHAR(10) UNIQUE NOT NULL,
  nama_bank VARCHAR(100) NOT NULL,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT timezone('utc', now()) NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT timezone('utc', now()) NOT NULL
);

-- =========================================================
-- 2. CREATE INDEXES
-- =========================================================

CREATE INDEX IF NOT EXISTS idx_master_bank_kode_bank
  ON master_bank(kode_bank);

CREATE INDEX IF NOT EXISTS idx_master_bank_nama_bank
  ON master_bank(nama_bank);

CREATE INDEX IF NOT EXISTS idx_master_bank_is_active
  ON master_bank(is_active);

-- =========================================================
-- 3. CREATE UPDATED_AT TRIGGER
-- =========================================================

-- Reuse the existing trigger function if available, otherwise create it
CREATE OR REPLACE FUNCTION update_master_bank_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_update_master_bank_updated_at
  BEFORE UPDATE ON master_bank
  FOR EACH ROW
  EXECUTE FUNCTION update_master_bank_updated_at();

-- =========================================================
-- 4. SEED COMMON INDONESIAN BANKS
-- =========================================================

INSERT INTO master_bank (kode_bank, nama_bank, is_active) VALUES
  -- Major National Banks
  ('BCA', 'Bank Central Asia', true),
  ('BNI', 'Bank Negara Indonesia', true),
  ('MANDIRI', 'Bank Mandiri', true),
  ('BRI', 'Bank Rakyat Indonesia', true),

  -- State-Owned Banks
  ('BTN', 'Bank Tabungan Negara', true),
  ('BPD', 'Bank Pembangunan Daerah', true),

  -- Private Banks
  ('CIMB', 'CIMB Niaga', true),
  ('PERMATA', 'Bank Permata', true),
  ('PANIN', 'Bank Panin', true),
  ('UOB', 'Bank UOB Indonesia', true),
  ('Maybank', 'Bank Maybank Indonesia', true),
  ('BUKOPIN', 'Bank Bukopin', true),
  ('JAGO', 'Bank Jago', true),

  -- Digital Banks
  ('DIGIO', 'Bank Digibank Indonesia', true),
  ('JENIUS', 'Jenius by BTPN', true),

  -- Islamic Banks
  ('MUAMALAT', 'Bank Muamalat Indonesia', true),
  ('BSI', 'Bank Syariah Indonesia', true),
  ('BTPN_SY', 'BTPN Syariah', true),
  ('BS_BUKOPIN', 'Bank Syariah Bukopin', true),

  -- Foreign Banks Operating in Indonesia
  ('CITIBANK', 'Citibank NA', true),
  ('HSBC', 'HSBC Indonesia', true),
  ('STD_CHART', 'Standard Chartered Bank', true),
  ('DEUTSCHE', 'Deutsche Bank AG', true),
  ('MIZUHO', 'Bank Mizuho Indonesia', true),

  -- Regional Development Banks (BPD) - Major Ones
  ('BPD_JABAR', 'Bank BPD Jabar Banten', true),
  ('BPD_JATENG', 'Bank BPD Jawa Tengah', true),
  ('BPD_JATIM', 'Bank BPD Jawa Timur', true),
  ('BPD_DKI', 'Bank DKI', true),
  ('BPD_BALI', 'Bank BPD Bali', true)
ON CONFLICT (kode_bank) DO NOTHING;

-- =========================================================
-- 5. COMMENTS FOR DOCUMENTATION
-- =========================================================

COMMENT ON TABLE master_bank IS
  'Master table for bank data. Single source of truth for bank information '
  'used in anggota and other tables. Replaces free-text nama_bank field.';

COMMENT ON COLUMN master_bank.id IS
  'Primary key UUID';

COMMENT ON COLUMN master_bank.kode_bank IS
  'Unique bank code (e.g., BCA, BNI, MANDIRI). Used as FK reference.';

COMMENT ON COLUMN master_bank.nama_bank IS
  'Full bank name (e.g., Bank Central Asia, Bank Negara Indonesia)';

COMMENT ON COLUMN master_bank.is_active IS
  'Whether this bank is active and can be used in the system';

COMMENT ON COLUMN master_bank.created_at IS
  'Timestamp when record was created';

COMMENT ON COLUMN master_bank.updated_at IS
  'Timestamp when record was last updated';

-- =========================================================
-- 6. ENABLE ROW LEVEL SECURITY (RLS)
-- =========================================================

ALTER TABLE master_bank ENABLE ROW LEVEL SECURITY;

-- Public read access (master data is reference data)
CREATE POLICY "Allow public read access on master_bank"
  ON master_bank FOR SELECT
  TO public
  USING (is_active = true);

-- Authenticated users can view all (including inactive)
CREATE POLICY "Allow authenticated to view all master_bank"
  ON master_bank FOR SELECT
  TO authenticated
  USING (true);

-- Only users with MANAGE_SYSTEM permission can insert/update/delete
CREATE POLICY "Allow system managers to manage master_bank"
  ON master_bank FOR ALL
  TO authenticated
  USING (
    -- Check if user has system management permission
    -- This requires joining with User/UserRole tables
    -- For now, we'll allow authenticated users and enforce at API level
    true
  )
  WITH CHECK (true);

-- =========================================================
-- END OF MIGRATION
-- =========================================================

-- Next migration (019): Add kode_bank FK to anggota table
-- and migrate existing nama_bank data


-- =====================================================
-- FILE: 020_create_master_tarif_dana_kematian.sql
-- =====================================================

-- ============================================
-- Phase 2: Master Tarif Dana Kematian
-- ============================================
-- Creates a master table for Dana Kematian tariff rates
-- Enables strict validation of besaran_dana_kematian based on kategori_anggota

-- =========================================================
-- 1. CREATE ENUM TYPE FOR TARIF KATEGORI
-- =========================================================

-- Note: Reusing existing kategori_anggota_enum values
-- This ensures consistency with anggota table

DO $$
BEGIN
  -- Check if type already exists before creating
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'kategori_anggota_tarif_enum') THEN
    CREATE TYPE kategori_anggota_tarif_enum AS ENUM (
      'biasa',
      'luar_biasa',
      'kehormatan'
    );
  END IF;
END $$;

-- =========================================================
-- 2. CREATE MASTER TARIF DANA KEMATIAN TABLE
-- =========================================================

CREATE TABLE IF NOT EXISTS master_tarif_dana_kematian (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  kategori_anggota kategori_anggota_tarif_enum NOT NULL,
  masa_kerja_min INT,
  masa_kerja_max INT,
  besaran_dana NUMERIC(14,2) NOT NULL,
  tanggal_berlaku DATE NOT NULL,
  tanggal_berakhir DATE,
  is_active BOOLEAN DEFAULT true,
  keterangan TEXT,
  created_at TIMESTAMPTZ DEFAULT timezone('utc', now()) NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT timezone('utc', now()) NOT NULL
);

-- NOTE: "satu tarif aktif per kategori" TIDAK bisa memakai EXCLUDE constraint —
-- ekspresi `tanggal_berakhir >= CURRENT_DATE` bukan IMMUTABLE dan syntax
-- `EXCLUDE (USING (...))` invalid di PostgreSQL. Selain itu seed di bawah justru
-- memakai BEBERAPA tarif aktif per kategori (dibedakan rentang masa kerja),
-- sehingga aturan yang benar adalah "satu tarif aktif per (kategori, rentang)".
-- Tarif aktif diambil lewat get_applicable_tarif(); index parsial non-unique
-- di bawah cukup untuk performa.

-- =========================================================
-- 3. CREATE INDEXES
-- =========================================================

CREATE INDEX IF NOT EXISTS idx_tarif_kategori_anggota
  ON master_tarif_dana_kematian(kategori_anggota);

CREATE INDEX IF NOT EXISTS idx_tarif_is_active
  ON master_tarif_dana_kematian(is_active);

CREATE INDEX IF NOT EXISTS idx_tarif_masa_kerja
  ON master_tarif_dana_kematian(masa_kerja_min, masa_kerja_max);

CREATE INDEX IF NOT EXISTS idx_tarif_tanggal_berlaku
  ON master_tarif_dana_kematian(tanggal_berlaku DESC);

-- NOTE: predicate index TIDAK BOLEH memakai CURRENT_DATE (tidak IMMUTABLE).
-- Filter tanggal berakhir dilakukan saat query (lihat get_applicable_tarif()).
CREATE INDEX IF NOT EXISTS idx_tarif_active_per_category
  ON master_tarif_dana_kematian(kategori_anggota, is_active)
  WHERE is_active = true;

-- =========================================================
-- 4. CREATE UPDATED_AT TRIGGER
-- =========================================================

CREATE OR REPLACE FUNCTION update_tarif_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_update_tarif_updated_at ON master_tarif_dana_kematian;
CREATE TRIGGER trg_update_tarif_updated_at
  BEFORE UPDATE ON master_tarif_dana_kematian
  FOR EACH ROW
  EXECUTE FUNCTION update_tarif_updated_at();

-- =========================================================
-- 5. ADD FOREIGN KEY TO dana_kematian (OPTIONAL)
-- =========================================================
-- This column will store the tarif_id for reference
-- The besaran_dana_kematian value must still match the tarif

ALTER TABLE dana_kematian
  ADD COLUMN IF NOT EXISTS tarif_id UUID REFERENCES master_tarif_dana_kematian(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_dakem_tarif_id
  ON dana_kematian(tarif_id);

-- =========================================================
-- 6. SEED INITIAL TARIFF DATA
-- =========================================================
-- Note: These are placeholder values. Actual amounts should be
-- determined by P2Tel management based on current policies.

INSERT INTO master_tarif_dana_kematian (
  kategori_anggota,
  masa_kerja_min,
  masa_kerja_max,
  besaran_dana,
  tanggal_berlaku,
  keterangan
) VALUES
  -- Kategori Biasa (standard pensioners)
  ('biasa', 0, 10, 3500000, '2024-01-01', 'Tarif dasar untuk kategori biasa, masa kerja 0-10 tahun'),
  ('biasa', 11, 20, 4500000, '2024-01-01', 'Tarif dasar untuk kategori biasa, masa kerja 11-20 tahun'),
  ('biasa', 21, 999, 5500000, '2024-01-01', 'Tarif dasar untuk kategori biasa, masa kerja >20 tahun'),

  -- Kategori Luar Biasa (exceptional pensioners)
  ('luar_biasa', 0, 10, 5000000, '2024-01-01', 'Tarif untuk kategori luar biasa, masa kerja 0-10 tahun'),
  ('luar_biasa', 11, 20, 6500000, '2024-01-01', 'Tarif untuk kategori luar biasa, masa kerja 11-20 tahun'),
  ('luar_biasa', 21, 999, 8000000, '2024-01-01', 'Tarif untuk kategori luar biasa, masa kerja >20 tahun'),

  -- Kategori Kehormatan (honorary pensioners)
  ('kehormatan', 0, 999, 10000000, '2024-01-01', 'Tarif untuk kategori kehormatan (fixed amount)')
ON CONFLICT DO NOTHING;

-- =========================================================
-- 7. CREATE HELPER FUNCTION TO GET APPLICABLE TARIFF
-- =========================================================

CREATE OR REPLACE FUNCTION get_applicable_tarif(
  p_kategori_anggota VARCHAR,
  p_masa_kerja INT DEFAULT NULL
)
RETURNS TABLE (
  tarif_id UUID,
  kategori_anggota VARCHAR,
  besaran_dana NUMERIC,
  masa_kerja_min INT,
  masa_kerja_max INT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    mt.id,
    mt.kategori_anggota::VARCHAR,
    mt.besaran_dana,
    mt.masa_kerja_min,
    mt.masa_kerja_max
  FROM master_tarif_dana_kematian mt
  WHERE mt.is_active = true
    AND mt.kategori_anggota = p_kategori_anggota::kategori_anggota_tarif_enum
    AND (mt.tanggal_berakhir IS NULL OR mt.tanggal_berakhir >= CURRENT_DATE)
    AND (
      p_masa_kerja IS NULL OR
      (p_masa_kerja BETWEEN COALESCE(mt.masa_kerja_min, 0) AND COALESCE(mt.masa_kerja_max, 999999))
    )
  ORDER BY
    mt.masa_kerja_min DESC NULLS LAST
  LIMIT 1;
END;
$$ LANGUAGE plpgsql;

-- =========================================================
-- 8. CREATE VALIDATION FUNCTION
-- =========================================================

CREATE OR REPLACE FUNCTION validate_dana_kematian_amount(
  p_besaran_dana NUMERIC,
  p_kategori_anggota VARCHAR
)
RETURNS BOOLEAN AS $$
DECLARE
  v_valid_amount BOOLEAN;
BEGIN
  -- Check if the amount matches any active tariff for the category
  SELECT EXISTS(
    SELECT 1
    FROM master_tarif_dana_kematian
    WHERE is_active = true
      AND kategori_anggota = p_kategori_anggota::kategori_anggota_tarif_enum
      AND (tanggal_berakhir IS NULL OR tanggal_berakhir >= CURRENT_DATE)
      AND besaran_dana = p_besaran_dana
  ) INTO v_valid_amount;

  RETURN v_valid_amount;
END;
$$ LANGUAGE plpgsql;

-- =========================================================
-- 9. COMMENTS FOR DOCUMENTATION
-- =========================================================

COMMENT ON TABLE master_tarif_dana_kematian IS
  'Master table for Dana Kematian tariff rates. '
  'Defines the benefit amount based on kategori_anggota and masa kerja. '
  'Strict validation: besaran_dana_kematian must match one of these tariffs.';

COMMENT ON COLUMN master_tarif_dana_kematian.id IS
  'Primary key UUID';

COMMENT ON COLUMN master_tarif_dana_kematian.kategori_anggota IS
  'Kategori anggota: biasa, luar_biasa, kehormatan';

COMMENT ON COLUMN master_tarif_dana_kematian.masa_kerja_min IS
  'Minimum masa kerja (years) for this tariff tier. NULL = no minimum';

COMMENT ON COLUMN master_tarif_dana_kematian.masa_kerja_max IS
  'Maximum masa kerja (years) for this tariff tier. NULL = no maximum';

COMMENT ON COLUMN master_tarif_dana_kematian.besaran_dana IS
  'Benefit amount in Rupiah. Must match exactly when creating dana_kematian records';

COMMENT ON COLUMN master_tarif_dana_kematian.tanggal_berlaku IS
  'Effective date when this tariff becomes active';

COMMENT ON COLUMN master_tarif_dana_kematian.tanggal_berakhir IS
  'End date for this tariff. NULL means currently active';

COMMENT ON COLUMN dana_kematian.tarif_id IS
  'Reference to master_tarif_dana_kematian. Links the claim to the applicable tariff rule';

COMMENT ON FUNCTION get_applicable_tarif IS
  'Helper function to get the applicable tariff for a given kategori_anggota and masa_kerja';

COMMENT ON FUNCTION validate_dana_kematian_amount IS
  'Validation function to check if a given amount matches defined tariffs';

-- =========================================================
-- 10. ENABLE ROW LEVEL SECURITY (RLS)
-- =========================================================

ALTER TABLE master_tarif_dana_kematian ENABLE ROW LEVEL SECURITY;

-- Public read access (master data is reference data)
DROP POLICY IF EXISTS "Allow public read access on master_tarif_dana_kematian" ON master_tarif_dana_kematian;
CREATE POLICY "Allow public read access on master_tarif_dana_kematian"
  ON master_tarif_dana_kematian FOR SELECT
  TO public
  USING (is_active = true);

-- Authenticated users can view all (including inactive)
DROP POLICY IF EXISTS "Allow authenticated to view all master_tarif" ON master_tarif_dana_kematian;
CREATE POLICY "Allow authenticated to view all master_tarif"
  ON master_tarif_dana_kematian FOR SELECT
  TO authenticated
  USING (true);

-- Only users with MANAGE_DANA_KEMATIAN permission can modify
DROP POLICY IF EXISTS "Allow dana kematian managers to modify master_tarif" ON master_tarif_dana_kematian;
CREATE POLICY "Allow dana kematian managers to modify master_tarif"
  ON master_tarif_dana_kematian FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- =========================================================
-- END OF MIGRATION
-- =========================================================

-- Next migration (021): Add audit trail to master tables


-- =====================================================
-- FILE: 021_add_audit_trail_to_master_tables.sql
-- =====================================================

-- ============================================
-- Phase 2: Add Audit Trail to Master Tables
-- ============================================
-- Adds created_by and updated_by fields to master tables
-- References auth.users (Supabase) for consistency with authentication

-- =========================================================
-- 1. ADD AUDIT COLUMNS TO master_cabang
-- =========================================================

ALTER TABLE master_cabang
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

COMMENT ON COLUMN master_cabang.created_by IS
  'UUID of user who created this record (references auth.users)';

COMMENT ON COLUMN master_cabang.updated_by IS
  'UUID of user who last updated this record (references auth.users)';

-- =========================================================
-- 2. ADD AUDIT COLUMNS TO nik_kepemilikan
-- =========================================================

ALTER TABLE nik_kepemilikan
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

COMMENT ON COLUMN nik_kepemilikan.created_by IS
  'UUID of user who created this NIK ownership record (references auth.users)';

COMMENT ON COLUMN nik_kepemilikan.updated_by IS
  'UUID of user who last updated this NIK ownership record (references auth.users)';

-- =========================================================
-- 3. ADD AUDIT COLUMNS TO master_bank
-- =========================================================

ALTER TABLE master_bank
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

COMMENT ON COLUMN master_bank.created_by IS
  'UUID of user who created this bank record (references auth.users)';

COMMENT ON COLUMN master_bank.updated_by IS
  'UUID of user who last updated this bank record (references auth.users)';

-- =========================================================
-- 4. ADD AUDIT COLUMNS TO NEW MASTER TABLES
-- =========================================================
-- These tables will be created in subsequent migrations:
-- - master_tarif_dana_kematian (020)
-- - master_kategori_bantuan (022)
-- - master_regional (024)
-- - master_witel (024)

-- =========================================================
-- 5. CREATE UPDATED_BY TRIGGER FUNCTION
-- =========================================================

CREATE OR REPLACE FUNCTION update_audit_updated_by()
RETURNS TRIGGER AS $$
BEGIN
  -- Get the current user from the session
  -- Note: This requires the request to set the local variable
  NEW.updated_by = COALESCE(
    current_setting('request.user.id', true)::UUID,
    NEW.updated_by
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- =========================================================
-- 6. APPLY TRIGGERS TO TABLES
-- =========================================================

-- Drop existing triggers if they exist
DROP TRIGGER IF EXISTS trg_audit_master_cabang_updated_by ON master_cabang;
DROP TRIGGER IF EXISTS trg_audit_nik_kepemilikan_updated_by ON nik_kepemilikan;
DROP TRIGGER IF EXISTS trg_audit_master_bank_updated_by ON master_bank;

-- Create triggers for master_cabang
CREATE TRIGGER trg_audit_master_cabang_updated_by
  BEFORE UPDATE ON master_cabang
  FOR EACH ROW
  EXECUTE FUNCTION update_audit_updated_by();

-- Create triggers for nik_kepemilikan
CREATE TRIGGER trg_audit_nik_kepemilikan_updated_by
  BEFORE UPDATE ON nik_kepemilikan
  FOR EACH ROW
  EXECUTE FUNCTION update_audit_updated_by();

-- Create triggers for master_bank
CREATE TRIGGER trg_audit_master_bank_updated_by
  BEFORE UPDATE ON master_bank
  FOR EACH ROW
  EXECUTE FUNCTION update_audit_updated_by();

-- =========================================================
-- 7. CREATE HELPER VIEW FOR AUDIT LOGS
-- =========================================================

CREATE OR REPLACE VIEW master_cabang_with_audit AS
SELECT
  mc.*,
  creator.email AS created_by_email,
  creator.raw_user_meta_data->>'name' AS created_by_name,
  updater.email AS updated_by_email,
  updater.raw_user_meta_data->>'name' AS updated_by_name
FROM master_cabang mc
LEFT JOIN auth.users creator ON mc.created_by = creator.id
LEFT JOIN auth.users updater ON mc.updated_by = updater.id;

COMMENT ON VIEW master_cabang_with_audit IS
  'View of master_cabang with user information for audit trails';

CREATE OR REPLACE VIEW nik_kepemilikan_with_audit AS
SELECT
  nk.*,
  creator.email AS created_by_email,
  creator.raw_user_meta_data->>'name' AS created_by_name,
  updater.email AS updated_by_email,
  updater.raw_user_meta_data->>'name' AS updated_by_name
FROM nik_kepemilikan nk
LEFT JOIN auth.users creator ON nk.created_by = creator.id
LEFT JOIN auth.users updater ON nk.updated_by = updater.id;

COMMENT ON VIEW nik_kepemilikan_with_audit IS
  'View of nik_kepemilikan with user information for audit trails';

-- =========================================================
-- 8. MIGRATE EXISTING RECORDS
-- =========================================================
-- For existing records, we'll set created_by and updated_by to NULL
-- This indicates they were created before audit tracking was implemented

-- Optionally, you could update them to a system user ID if you have one

-- =========================================================
-- 9. CREATE INDEX FOR AUDIT QUERIES
-- =========================================================

CREATE INDEX IF NOT EXISTS idx_master_cabang_created_by
  ON master_cabang(created_by);

CREATE INDEX IF NOT EXISTS idx_master_cabang_updated_by
  ON master_cabang(updated_by);

CREATE INDEX IF NOT EXISTS idx_nik_kepemilikan_created_by
  ON nik_kepemilikan(created_by);

CREATE INDEX IF NOT EXISTS idx_nik_kepemilikan_updated_by
  ON nik_kepemilikan(updated_by);

CREATE INDEX IF NOT EXISTS idx_master_bank_created_by
  ON master_bank(created_by);

CREATE INDEX IF NOT EXISTS idx_master_bank_updated_by
  ON master_bank(updated_by);

-- =========================================================
-- 10. AUDIT POLICY FOR auth.users ACCESS
-- =========================================================

-- Grant necessary permissions on auth.users for the views
-- Note: auth.users typically has RLS enabled

-- =========================================================
-- END OF MIGRATION
-- =========================================================

-- Notes for API Implementation:
-- 1. When inserting records, extract user.id from session and set created_by
-- 2. When updating records, set the local variable: SET LOCAL request.user.id = '<user_uuid>';
-- 3. Use the audit views (*_with_audit) for displaying audit information

-- Next migration (022): Create Master Kategori Bantuan table


-- =====================================================
-- FILE: 022_create_master_kategori_bantuan.sql
-- =====================================================

-- ============================================
-- Phase 2: Master Kategori Bantuan
-- ============================================
-- Creates a master table for bantuan (assistance) categories
-- Replaces free-text kategori_bantuan field in anggota table

-- =========================================================
-- 1. CREATE MASTER KATEGORI BANTUAN TABLE
-- =========================================================

CREATE TABLE IF NOT EXISTS master_kategori_bantuan (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  kode_kategori VARCHAR(20) UNIQUE NOT NULL,
  nama_kategori VARCHAR(100) NOT NULL,
  deskripsi TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT timezone('utc', now()) NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT timezone('utc', now()) NOT NULL,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

-- =========================================================
-- 2. CREATE INDEXES
-- =========================================================

CREATE INDEX IF NOT EXISTS idx_master_kategori_bantuan_kode
  ON master_kategori_bantuan(kode_kategori);

CREATE INDEX IF NOT EXISTS idx_master_kategori_bantuan_nama
  ON master_kategori_bantuan(nama_kategori);

CREATE INDEX IF NOT EXISTS idx_master_kategori_bantuan_is_active
  ON master_kategori_bantuan(is_active);

-- =========================================================
-- 3. CREATE UPDATED_AT TRIGGER
-- =========================================================

CREATE OR REPLACE FUNCTION update_kategori_bantuan_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_update_kategori_bantuan_updated_at
  BEFORE UPDATE ON master_kategori_bantuan
  FOR EACH ROW
  EXECUTE FUNCTION update_kategori_bantuan_updated_at();

-- Apply updated_by trigger
CREATE TRIGGER trg_audit_kategori_bantuan_updated_by
  BEFORE UPDATE ON master_kategori_bantuan
  FOR EACH ROW
  EXECUTE FUNCTION update_audit_updated_by();

-- =========================================================
-- 4. SEED COMMON BANTUAN CATEGORIES
-- =========================================================

INSERT INTO master_kategori_bantuan (kode_kategori, nama_kategori, deskripsi) VALUES
  -- Existing categories from anggota table
  ('BANSOS', 'Bantuan Sosial', 'Bantuan sosial rutin untuk anggota'),
  ('BANTUAN_MEDIS', 'Bantuan Medis', 'Bantuan untuk keperluan medis/kesehatan'),
  ('BANTUAN_PENDIDIKAN', 'Bantuan Pendidikan', 'Bantuan untuk keperluan pendidikan'),
  ('BANTUAN_RUMAH', 'Bantuan Perbaikan Rumah', 'Bantuan untuk perbaikan/tempat tinggal'),

  -- Additional common categories
  ('BANTUAN_DARURAT', 'Bantuan Darurat', 'Bantuan untuk keadaan darurat'),
  ('BANTUAN_KEMATIAN', 'Bantuan Kematian Keluarga', 'Bantuan duka cita ketika keluarga meninggal'),
  ('BANTUAN_BENCANA', 'Bantuan Bencana Alam', 'Bantuan untuk korban bencana alam'),
  ('BANTUAN_IBADAH', 'Bantuan Ibadah', 'Bantuan untuk keperluan ibadah'),
  ('BANTUAN_TRANSPORTASI', 'Bantuan Transportasi', 'Bantuan untuk keperluan transportasi'),
  ('BANTUAN_LAINNYA', 'Bantuan Lainnya', 'Kategori bantuan lainnya')
ON CONFLICT (kode_kategori) DO NOTHING;

-- =========================================================
-- 5. ADD KODE_KATEGORI TO anggota TABLE
-- =========================================================

ALTER TABLE anggota
  ADD COLUMN IF NOT EXISTS kategori_bantuan_id UUID REFERENCES master_kategori_bantuan(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_anggota_kategori_bantuan_id
  ON anggota(kategori_bantuan_id);

-- =========================================================
-- 6. MIGRATE EXISTING DATA
-- =========================================================
-- Try to match existing free-text kategori_bantuan to master records

UPDATE anggota a
SET kategori_bantuan_id = mkb.id
FROM master_kategori_bantuan mkb
WHERE a.kategori_bantuan IS NOT NULL
  AND (
    a.kategori_bantuan = mkb.nama_kategori OR
    LOWER(a.kategori_bantuan) = LOWER(mkb.nama_kategori) OR
    a.kategori_bantuan LIKE '%' || mkb.nama_kategori || '%'
  )
  AND a.kategori_bantuan_id IS NULL;

-- =========================================================
-- 7. UPDATE COMMENTS
-- =========================================================

COMMENT ON TABLE master_kategori_bantuan IS
  'Master table for bantuan (assistance) categories. '
  'Standardizes kategori_bantuan values across the system.';

COMMENT ON COLUMN master_kategori_bantuan.id IS
  'Primary key UUID';

COMMENT ON COLUMN master_kategori_bantuan.kode_kategori IS
  'Unique category code (e.g., BANSOS, BANTUAN_MEDIS)';

COMMENT ON COLUMN master_kategori_bantuan.nama_kategori IS
  'Display name of the category';

COMMENT ON COLUMN master_kategori_bantuan.deskripsi IS
  'Detailed description of what this category covers';

COMMENT ON COLUMN anggota.kategori_bantuan_id IS
  'Foreign key reference to master_kategori_bantuan. '
  'Replaces free-text kategori_bantuan field.';

COMMENT ON COLUMN anggota.kategori_bantuan IS
  'Legacy text field. New records should use kategori_bantuan_id FK. '
  'Keep for historical accuracy.';

-- =========================================================
-- 8. CREATE VIEW FOR ACTIVE CATEGORIES
-- =========================================================

CREATE OR REPLACE VIEW active_kategori_bantuan AS
SELECT id, kode_kategori, nama_kategori, deskripsi
FROM master_kategori_bantuan
WHERE is_active = true
ORDER BY nama_kategori;

COMMENT ON VIEW active_kategori_bantuan IS
  'View of active bantuan categories for dropdown selection';

-- =========================================================
-- 9. ENABLE ROW LEVEL SECURITY (RLS)
-- =========================================================

ALTER TABLE master_kategori_bantuan ENABLE ROW LEVEL SECURITY;

-- Public read access (master data is reference data)
CREATE POLICY "Allow public read access on master_kategori_bantuan"
  ON master_kategori_bantuan FOR SELECT
  TO public
  USING (is_active = true);

-- Authenticated users can view all (including inactive)
CREATE POLICY "Allow authenticated to view all master_kategori_bantuan"
  ON master_kategori_bantuan FOR SELECT
  TO authenticated
  USING (true);

-- Only users with MANAGE_KEANGGOTAAN permission can modify
CREATE POLICY "Allow keanggotaan managers to modify master_kategori_bantuan"
  ON master_kategori_bantuan FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- =========================================================
-- 10. VERIFY MIGRATION
-- =========================================================

-- Check how many anggota records have kategori_bantuan
SELECT
  COUNT(*) as total_anggota,
  COUNT(kategori_bantuan_id) as with_kategori_fk,
  COUNT(kategori_bantuan) as with_kategori_text,
  COUNT(*) - COUNT(kategori_bantuan_id) as still_without_fk
FROM anggota
WHERE deleted_at IS NULL;

-- =========================================================
-- END OF MIGRATION
-- =========================================================

-- Next migration (023): Clarify anggota status fields


-- =====================================================
-- FILE: 20260513_create_chat_messages.sql
-- =====================================================

-- ============================================================
-- SIPATEL Chat Messages Table
-- Run this in your Supabase SQL editor
-- ============================================================

CREATE TABLE IF NOT EXISTS chat_messages (
  id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     TEXT         NOT NULL,
  user_name   TEXT         NOT NULL,
  user_avatar TEXT,
  user_email  TEXT,
  message     TEXT         NOT NULL,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_created_at ON chat_messages (created_at ASC);

ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "service role full access" ON chat_messages
  USING (TRUE)
  WITH CHECK (TRUE);


-- =====================================================
-- FILE: 20260513_create_notifications.sql
-- =====================================================

-- ============================================================
-- SIPATEL Notifications Table
-- Run this in your Supabase SQL editor
-- ============================================================

CREATE TABLE IF NOT EXISTS notifications (
  id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  title       TEXT         NOT NULL,
  message     TEXT         NOT NULL,
  type        VARCHAR(20)  NOT NULL DEFAULT 'info',   -- info | success | warning | error
  category    VARCHAR(50)  NOT NULL DEFAULT 'system', -- dana_kematian | dana_sosial | keanggotaan | system
  event_type  VARCHAR(100),                           -- dana_kematian_created | dana_kematian_selesai | ...
  link        TEXT,                                   -- e.g. /pelayanan/dana-kematian?id=xxx
  metadata    JSONB        NOT NULL DEFAULT '{}',
  is_read     BOOLEAN      NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_is_read     ON notifications (is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at  ON notifications (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_category    ON notifications (category);

-- Allow service role full access (used by Next.js API routes via supabaseAdmin)
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "service role full access" ON notifications
  USING (TRUE)
  WITH CHECK (TRUE);

-- Optional: auto-delete notifications older than 90 days
-- You can set up a Supabase cron job for this:
-- DELETE FROM notifications WHERE created_at < NOW() - INTERVAL '90 days';


-- =====================================================
-- FILE: 20260520_notification_routing.sql
-- =====================================================

-- ============================================================
-- Notification Routing Config
-- Allows dynamic per-event notification targeting by role.
-- ============================================================

-- 1. Add target_role_slugs to notifications table
ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS target_role_slugs TEXT[] DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_notifications_target_roles
  ON notifications USING GIN(target_role_slugs);

-- 2. Notification routing rules table
CREATE TABLE IF NOT EXISTS notification_routing (
  id               UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type       VARCHAR(100) NOT NULL UNIQUE,
  event_label      TEXT         NOT NULL,
  description      TEXT,
  target_role_slugs TEXT[]      NOT NULL DEFAULT '{}',
  is_enabled       BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notification_routing_event
  ON notification_routing (event_type);

ALTER TABLE notification_routing ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service role full access" ON notification_routing
  USING (TRUE) WITH CHECK (TRUE);

-- 3. Default routing rules
INSERT INTO notification_routing (event_type, event_label, description, target_role_slugs) VALUES
  ('dana_kematian_created',
   'Data Dana Kematian Dibuat',
   'Dikirim ke PP ketika Staff PC / Kepala PC menambah data pengajuan baru.',
   ARRAY['pp_kepala']),

  ('dana_kematian_proses_pusat',
   'Pengajuan Dikirim ke Pusat',
   'Dikirim ke PP ketika Staff PC / Kepala PC mengajukan berkas ke Pusat.',
   ARRAY['pp_kepala']),

  ('dana_kematian_verified',
   'Pengajuan Disetujui PP',
   'Dikirim ke Keuangan ketika Kepala PP menyetujui pengajuan dana kematian.',
   ARRAY['keuangan']),

  ('dana_kematian_penyaluran',
   'Penyaluran Disetujui Keuangan',
   'Dikirim ke PP ketika Keuangan menyetujui penyaluran dana.',
   ARRAY['pp_kepala']),

  ('dana_kematian_selesai',
   'Transfer Dana Dikonfirmasi',
   'Dikirim ke PC ketika Kepala PP mengkonfirmasi transfer dana ke ahli waris.',
   ARRAY['pc_staff', 'pc_kepala']),

  ('dana_kematian_ditolak',
   'Pengajuan Ditolak',
   'Dikirim ke PC ketika pengajuan dana kematian ditolak.',
   ARRAY['pc_staff', 'pc_kepala']),

  ('dana_kematian_updated',
   'Data Pengajuan Diperbarui',
   'Dikirim ketika data pengajuan diperbarui secara umum.',
   ARRAY[]::TEXT[]),

  ('dokumen_verified',
   'Dokumen Terverifikasi',
   'Dikirim ketika dokumen pengajuan diverifikasi oleh PP.',
   ARRAY['pc_staff', 'pc_kepala'])

ON CONFLICT (event_type) DO NOTHING;


-- =====================================================
-- FILE: 023_add_dakem_workflow_statuses.sql
-- =====================================================

-- =====================================================
-- MIGRATION 023: Add DAKEM UAT workflow statuses
-- =====================================================
-- UAT 2026 introduced a new submission flow:
--   Draft → Verifikasi Pusat → Koreksi/Batal/Ditolak/Valid
--         → Penyaluran → Terima Ahli Waris → Laporan → Selesai
--
-- New enum values:
--   draft             — partially filled form, on going process
--   batal             — submission canceled by the branch (record is KEPT)
--   terima_ahli_waris — funds handed over to the heir (handover doc uploaded,
--                       forwarded to the Finance module)
--   laporan           — branch report uploaded (forwarded to the Archive
--                       Management module)
--
-- Legacy values (dilaporkan, verifikasi_cabang, pending_dokumen, revisi_pusat)
-- are kept and displayed under the new flow labels — no data migration.
-- =====================================================

ALTER TYPE status_proses_dakem_enum ADD VALUE IF NOT EXISTS 'draft';
ALTER TYPE status_proses_dakem_enum ADD VALUE IF NOT EXISTS 'batal';
ALTER TYPE status_proses_dakem_enum ADD VALUE IF NOT EXISTS 'terima_ahli_waris';
ALTER TYPE status_proses_dakem_enum ADD VALUE IF NOT EXISTS 'laporan';

-- Notification routing for the new workflow events.
-- NOTE: target_role_slugs is NOT NULL — an empty array would DISABLE the
-- event, so follow the role-target convention used in
-- 20260520_notification_routing.sql.
INSERT INTO notification_routing (event_type, event_label, description, target_role_slugs) VALUES
  ('dana_kematian_terima_ahli_waris', 'Dana Diterima Ahli Waris', 'Dikirim ketika PC mengonfirmasi penyerahan dana ke ahli waris; berkas diteruskan ke modul Keuangan.', ARRAY['pc_staff', 'pc_kepala', 'pp_kepala']),
  ('dana_kematian_laporan', 'Laporan Cabang Diupload', 'Dikirim ketika PC mengupload laporan cabang; laporan diteruskan ke modul Arsip.', ARRAY['pc_staff', 'pc_kepala', 'pp_kepala']),
  ('dana_kematian_batal', 'Pengajuan Dibatalkan', 'Dikirim ketika pengajuan dana kematian dibatalkan oleh cabang; data tetap tersimpan sebagai arsip.', ARRAY['pc_staff', 'pc_kepala', 'pp_kepala'])
ON CONFLICT (event_type) DO NOTHING;

-- Documentation
COMMENT ON TYPE status_proses_dakem_enum IS '
Dana Kematian workflow status enum.

Complete list of valid statuses (must match lib/supabase.ts StatusProsesDakemEnum
and lib/workflow/dana-kematian-status.ts):

  draft             — Partially filled form (on going process)          [NEW]
  dilaporkan        — Legacy: shown under the Draft stage
  verifikasi_cabang — Legacy: shown under the Draft stage
  proses_pusat      — Submitted, being verified by PP (Verifikasi Pusat)
  pending_dokumen   — Legacy: shown as Koreksi
  revisi_pusat      — Legacy: shown as Koreksi
  batal             — Canceled by branch; record kept, no deletion    [NEW]
  ditolak           — Rejected
  verified          — PP validation completed (Valid)
  penyaluran        — Approved, funds being distributed
  terima_ahli_waris — Funds handed to heir, berkas sent to Finance    [NEW]
  laporan           — Branch report uploaded, sent to Archive module  [NEW]
  selesai           — Complete

Migration 023: Added draft, batal, terima_ahli_waris, laporan for the UAT workflow.
';


-- =====================================================
-- FILE: 024_create_regional_witel_hierarchy.sql
-- =====================================================

-- ============================================
-- Phase 2: Create Regional/Witel Hierarchy Tables
-- ============================================
-- Normalizes area_regional and area_witel references
-- Creates proper master tables and FK relationships

-- =========================================================
-- 1. CREATE MASTER REGIONAL TABLE
-- =========================================================

CREATE TABLE IF NOT EXISTS master_regional (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  kode_regional VARCHAR(10) UNIQUE NOT NULL,
  nama_regional VARCHAR(100) NOT NULL,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT timezone('utc', now()) NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT timezone('utc', now()) NOT NULL,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

-- =========================================================
-- 2. CREATE MASTER WITEL TABLE
-- =========================================================

CREATE TABLE IF NOT EXISTS master_witel (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  kode_witel VARCHAR(10) UNIQUE NOT NULL,
  nama_witel VARCHAR(100) NOT NULL,
  regional_id UUID REFERENCES master_regional(id) ON DELETE SET NULL,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT timezone('utc', now()) NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT timezone('utc', now()) NOT NULL,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

-- =========================================================
-- 3. CREATE INDEXES
-- =========================================================

-- Regional indexes
CREATE INDEX IF NOT EXISTS idx_master_regional_kode
  ON master_regional(kode_regional);

CREATE INDEX IF NOT EXISTS idx_master_regional_nama
  ON master_regional(nama_regional);

CREATE INDEX IF NOT EXISTS idx_master_regional_is_active
  ON master_regional(is_active);

-- Witel indexes
CREATE INDEX IF NOT EXISTS idx_master_witel_kode
  ON master_witel(kode_witel);

CREATE INDEX IF NOT EXISTS idx_master_witel_nama
  ON master_witel(nama_witel);

CREATE INDEX IF NOT EXISTS idx_master_witel_regional_id
  ON master_witel(regional_id);

CREATE INDEX IF NOT EXISTS idx_master_witel_is_active
  ON master_witel(is_active);

-- =========================================================
-- 4. CREATE TRIGGERS
-- =========================================================

-- Regional updated_at trigger
CREATE OR REPLACE FUNCTION update_regional_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_update_regional_updated_at
  BEFORE UPDATE ON master_regional
  FOR EACH ROW
  EXECUTE FUNCTION update_regional_updated_at();

CREATE TRIGGER trg_audit_regional_updated_by
  BEFORE UPDATE ON master_regional
  FOR EACH ROW
  EXECUTE FUNCTION update_audit_updated_by();

-- Witel updated_at trigger
CREATE OR REPLACE FUNCTION update_witel_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_update_witel_updated_at
  BEFORE UPDATE ON master_witel
  FOR EACH ROW
  EXECUTE FUNCTION update_witel_updated_at();

CREATE TRIGGER trg_audit_witel_updated_by
  BEFORE UPDATE ON master_witel
  FOR EACH ROW
  EXECUTE FUNCTION update_audit_updated_by();

-- =========================================================
-- 5. ADD FK COLUMNS TO master_cabang
-- =========================================================

ALTER TABLE master_cabang
  ADD COLUMN IF NOT EXISTS regional_id UUID REFERENCES master_regional(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS witel_id UUID REFERENCES master_witel(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_master_cabang_regional_id
  ON master_cabang(regional_id);

CREATE INDEX IF NOT EXISTS idx_master_cabang_witel_id
  ON master_cabang(witel_id);

-- =========================================================
-- 6. SEED COMMON REGIONAL DATA
-- =========================================================
-- Note: These are placeholder values. Actual regional data should be
-- populated based on P2Tel's organizational structure

INSERT INTO master_regional (kode_regional, nama_regional) VALUES
  -- Major regionals (placeholder structure)
  ('REG_JABAR', 'Regional Jawa Barat'),
  ('REG_JATENG', 'Regional Jawa Tengah'),
  ('REG_JATIM', 'Regional Jawa Timur'),
  ('REG_JKT', 'Regional DKI Jakarta'),
  ('REG_BALI', 'Regional Bali'),
  ('REG_SUMUT', 'Regional Sumatera Utara'),
  ('REG_SUMBAR', 'Regional Sumatera Barat'),
  ('REG_SUMSEL', 'Regional Sumatera Selatan'),
  ('REG_KALBAR', 'Regional Kalimantan Barat'),
  ('REG_KLTG', 'Regional Kalimantan Tengah'),
  ('REG_KALTIM', 'Regional Kalimantan Timur'),
  ('REG_SULSEL', 'Regional Sulawesi Selatan'),
  ('REG_SULUT', 'Regional Sulawesi Utara'),
  ('REG_PAPUA', 'Regional Papua')
ON CONFLICT (kode_regional) DO NOTHING;

-- =========================================================
-- 7. SEED COMMON WITEL DATA
-- =========================================================

INSERT INTO master_witel (kode_witel, nama_witel, regional_id) VALUES
  -- Jabar Witels
  ('WTL_BDG', 'Witel Bandung', (SELECT id FROM master_regional WHERE kode_regional = 'REG_JABAR')),
  ('WTL_BGR', 'Witel Bogor', (SELECT id FROM master_regional WHERE kode_regional = 'REG_JABAR')),
  ('WTL_BKS', 'Witel Bekasi', (SELECT id FROM master_regional WHERE kode_regional = 'REG_JABAR')),

  -- Jakarta Witels
  ('WTL_JKS', 'Witel Jakarta Selatan', (SELECT id FROM master_regional WHERE kode_regional = 'REG_JKT')),
  ('WTL_JKU', 'Witel Jakarta Timur', (SELECT id FROM master_regional WHERE kode_regional = 'REG_JKT')),
  ('WTL_JKB', 'Witel Jakarta Barat', (SELECT id FROM master_regional WHERE kode_regional = 'REG_JKT')),
  ('WTL_JKP', 'Witel Jakarta Pusat', (SELECT id FROM master_regional WHERE kode_regional = 'REG_JKT')),

  -- Jateng Witels
  ('WTL_SMG', 'Witel Semarang', (SELECT id FROM master_regional WHERE kode_regional = 'REG_JATENG')),
  ('WTL_SLO', 'Witel Solo', (SELECT id FROM master_regional WHERE kode_regional = 'REG_JATENG')),
  ('WTL_TGL', 'Witel Tegal', (SELECT id FROM master_regional WHERE kode_regional = 'REG_JATENG')),

  -- Jatim Witels
  ('WTL_SBY', 'Witel Surabaya', (SELECT id FROM master_regional WHERE kode_regional = 'REG_JATIM')),
  ('WTL_MLG', 'Witel Malang', (SELECT id FROM master_regional WHERE kode_regional = 'REG_JATIM')),
  ('WTL_KDR', 'Witel Kediri', (SELECT id FROM master_regional WHERE kode_regional = 'REG_JATIM')),

  -- Bali
  ('WTL_DPS', 'Witel Denpasar', (SELECT id FROM master_regional WHERE kode_regional = 'REG_BALI')),

  -- Sumut
  ('WTL_MDN', 'Witel Medan', (SELECT id FROM master_regional WHERE kode_regional = 'REG_SUMUT')),
  ('WTL_PKU', 'Witel Pekanbaru', (SELECT id FROM master_regional WHERE kode_regional = 'REG_SUMUT'))
ON CONFLICT (kode_witel) DO NOTHING;

-- =========================================================
-- 8. MIGRATE EXISTING master_cabang DATA
-- =========================================================

-- Try to match existing area_regional to master_regional
UPDATE master_cabang mc
SET regional_id = mr.id
FROM master_regional mr
WHERE mc.area_regional IS NOT NULL
  AND (
    mc.area_regional = mr.nama_regional OR
    LOWER(mc.area_regional) = LOWER(mr.nama_regional) OR
    mc.area_regional LIKE '%' || mr.nama_regional || '%'
  )
  AND mc.regional_id IS NULL;

-- Try to match existing area_witel to master_witel
UPDATE master_cabang mc
SET witel_id = mw.id
FROM master_witel mw
WHERE mc.area_witel IS NOT NULL
  AND (
    mc.area_witel = mw.nama_witel OR
    LOWER(mc.area_witel) = LOWER(mw.nama_witel) OR
    mc.area_witel LIKE '%' || mw.nama_witel || '%'
  )
  AND mc.witel_id IS NULL;

-- =========================================================
-- 9. UPDATE COMMENTS
-- =========================================================

COMMENT ON TABLE master_regional IS
  'Master table for Regional data. Represents area_regional in organizational hierarchy.';

COMMENT ON TABLE master_witel IS
  'Master table for Witel data. Represents area_witel in organizational hierarchy. '
  'Each witel belongs to a regional.';

COMMENT ON COLUMN master_cabang.regional_id IS
  'Foreign key reference to master_regional. Replaces free-text area_regional.';

COMMENT ON COLUMN master_cabang.witel_id IS
  'Foreign key reference to master_witel. Replaces free-text area_witel.';

COMMENT ON COLUMN master_cabang.area_regional IS
  'Legacy text field for historical accuracy. New records should use regional_id FK.';

COMMENT ON COLUMN master_cabang.area_witel IS
  'Legacy text field for historical accuracy. New records should use witel_id FK.';

-- =========================================================
-- 10. CREATE VIEWS FOR HIERARCHY
-- =========================================================

CREATE OR REPLACE VIEW master_cabang_with_witel_regional AS
SELECT
  mc.*,
  mr.kode_regional,
  mr.nama_regional,
  mw.kode_witel,
  mw.nama_witel
FROM master_cabang mc
LEFT JOIN master_regional mr ON mc.regional_id = mr.id
LEFT JOIN master_witel mw ON mc.witel_id = mw.id;

COMMENT ON VIEW master_cabang_with_witel_regional IS
  'View of master_cabang with joined regional and witel information';

-- =========================================================
-- 11. ENABLE ROW LEVEL SECURITY (RLS)
-- =========================================================

ALTER TABLE master_regional ENABLE ROW LEVEL SECURITY;
ALTER TABLE master_witel ENABLE ROW LEVEL SECURITY;

-- Public read access
CREATE POLICY "Allow public read access on master_regional"
  ON master_regional FOR SELECT
  TO public
  USING (is_active = true);

CREATE POLICY "Allow public read access on master_witel"
  ON master_witel FOR SELECT
  TO public
  USING (is_active = true);

-- Authenticated users can view all
CREATE POLICY "Allow authenticated to view all master_regional"
  ON master_regional FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated to view all master_witel"
  ON master_witel FOR SELECT
  TO authenticated
  USING (true);

-- System managers can modify
CREATE POLICY "Allow system managers to modify master_regional"
  ON master_regional FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow system managers to modify master_witel"
  ON master_witel FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- =========================================================
-- 12. VERIFY MIGRATION
-- =========================================================

-- Check how many cabang have regional/witel assigned
SELECT
  COUNT(*) as total_cabang,
  COUNT(regional_id) as with_regional_fk,
  COUNT(area_regional) as with_regional_text,
  COUNT(witel_id) as with_witel_fk,
  COUNT(area_witel) as with_witel_text
FROM master_cabang;

-- =========================================================
-- END OF MIGRATION
-- =========================================================

-- Notes for anggota table:
-- The anggota table (cabang_area_regional, cabang_area_witel) remains
-- as denormalized cache fields. These are NOT migrated to FK because
-- they represent historical snapshots of what was correct at the time
-- the anggota was created/updated, not current organizational data.

-- Next migration (025): Create batch operation log table


-- =====================================================
-- FILE: 026_formalize_dakem_document_columns.sql
-- =====================================================

-- =====================================================
-- MIGRATION 026: Formalize Dakem document columns (drift reconciliation)
-- =====================================================
-- Kolom-kolom berikut SUDAH ADA di database produksi (digunakan oleh form
-- pengajuan Dana Kematian) tetapi belum pernah diformalkan di file migrasi:
--   - file_surat_keterangan       (Dokumen-7 — Surat Permohonan)
--   - dokumen_surat_keterangan_verified
--   - dokumen_pendukung_verified  (Dokumen-8 — Dokumen Pendukung)
--   - document_metadata           (JSONB; keterangan dokumen, sumber akte,
--                                  konfirmasi KK, rejection note, dll.)
--
-- Migration ini idempotent (ADD COLUMN IF NOT EXISTS) — tidak mengubah data
-- apa pun, hanya memastikan skema terdefinisi di semua environment.
--
-- Field "Keterangan" Dokumen-7 & Dokumen-8 (pola Dokumen-1 SK Pensiun)
-- disimpan pada document_metadata dengan key:
--   - surat_permohonan_keterangan
--   - dokumen_pendukung_keterangan
-- =====================================================

ALTER TABLE dana_kematian
  ADD COLUMN IF NOT EXISTS file_surat_keterangan TEXT,
  ADD COLUMN IF NOT EXISTS dokumen_surat_keterangan_verified BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS dokumen_pendukung_verified BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS document_metadata JSONB DEFAULT '{}'::jsonb;

COMMENT ON COLUMN dana_kematian.file_surat_keterangan IS 'Dokumen-7: Surat Permohonan/pengantar resmi dari cabang (URL)';
COMMENT ON COLUMN dana_kematian.dokumen_surat_keterangan_verified IS 'Flag verifikasi PP untuk Dokumen-7 (Surat Permohonan)';
COMMENT ON COLUMN dana_kematian.dokumen_pendukung_verified IS 'Flag verifikasi PP untuk Dokumen-8 (Dokumen Pendukung, opsional)';
COMMENT ON COLUMN dana_kematian.document_metadata IS 'Metadata dokumen (jsonb): keterangan dokumen (sk_pensiun_hilang_keterangan, surat_nikah_keterangan, surat_permohonan_keterangan, dokumen_pendukung_keterangan), sumber akte kematian, konfirmasi KK, rejection note, laporan cabang, dll.';

-- =====================================================
-- Daftar dokumen wajib ("Berkas Lengkap") dikonfigurasi terpusat pada
-- lib/config/dana-kematian-berkas.ts (dipakai bersama frontend & backend).
-- Menambah dokumen wajib baru di masa depan cukup:
--   1. Tambah kolom file_* TEXT + dokumen_*_verified BOOLEAN di sini.
--   2. Tambah folder bucket + validasi folder di app/api/upload.
--   3. Tambah entri pada BERKAS_DOCUMENTS (requiredForLengkap: true).
-- =====================================================

-- END OF MIGRATION


-- =====================================================
-- FILE: 027_dakem_claim_config_anggota_approval.sql
-- =====================================================

-- =====================================================
-- MIGRATION 027: Dakem claim/assignment, dynamic config,
-- anggota approval & mutasi history
-- =====================================================
-- 1) Penugasan (claim) pengajuan Dana Kematian antar-cabang:
--    satu pengajuan hanya dapat diproses cabang yang meng-claim.
--    Claim dilakukan lewat UPDATE atomik (WHERE claim_status='tersedia')
--    sehingga aman terhadap dua cabang yang claim bersamaan.
-- 2) Konfigurasi dinamis Dana Kematian yang dikelola admin pusat
--    (batas masa kedaluwarsa pengajuan + daftar dokumen wajib),
--    lengkap dengan tabel riwayat perubahan konfigurasi.
-- 3) Approval perubahan data anggota (Edit/Hapus) sebelum data utama diubah.
-- 4) Riwayat mutasi anggota antar-cabang (append-only).
--
-- Migration ini idempotent dan TIDAK mengubah/menghapus data lama.
-- =====================================================

-- =====================================================
-- 1. PENUGASAN (CLAIM) PENGAJUAN DANA KEMATIAN
-- =====================================================

ALTER TABLE dana_kematian
  ADD COLUMN IF NOT EXISTS claim_status VARCHAR(20) NOT NULL DEFAULT 'tersedia'
    CHECK (claim_status IN ('tersedia', 'diklaim')),
  ADD COLUMN IF NOT EXISTS cabang_pemilik_kode VARCHAR(20),
  ADD COLUMN IF NOT EXISTS diklaim_oleh VARCHAR(255),
  ADD COLUMN IF NOT EXISTS diklaim_pada TIMESTAMPTZ;

-- Konsistensi: status 'diklaim' wajib mencatat user pengambil
ALTER TABLE dana_kematian
  DROP CONSTRAINT IF EXISTS chk_dakem_claim_owner;
ALTER TABLE dana_kematian
  ADD CONSTRAINT chk_dakem_claim_owner
    CHECK (claim_status = 'tersedia' OR diklaim_oleh IS NOT NULL);

-- FK ke master_cabang (dibungkus DO block supaya aman dijalankan ulang)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'fk_dakem_cabang_pemilik'
  ) THEN
    ALTER TABLE dana_kematian
      ADD CONSTRAINT fk_dakem_cabang_pemilik
      FOREIGN KEY (cabang_pemilik_kode)
      REFERENCES master_cabang(kode_cabang)
      ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_dakem_claim_status
  ON dana_kematian(claim_status);
CREATE INDEX IF NOT EXISTS idx_dakem_diklaim_oleh
  ON dana_kematian(diklaim_oleh);

COMMENT ON COLUMN dana_kematian.claim_status IS 'Status penugasan: tersedia (belum diklaim cabang) / diklaim (milik satu cabang)';
COMMENT ON COLUMN dana_kematian.cabang_pemilik_kode IS 'Kode cabang pemilik pengajuan (cabang yang meng-claim / ditugaskan)';
COMMENT ON COLUMN dana_kematian.diklaim_oleh IS 'ID user yang meng-claim pengajuan (Prisma User.id)';
COMMENT ON COLUMN dana_kematian.diklaim_pada IS 'Waktu pengajuan diklaim/ditugaskan';

-- Formalisasi kolom catatan verifikasi pusat (sudah dipakai API verifikasi
-- tetapi belum pernah didefinisikan di file migrasi — drift skema).
ALTER TABLE dana_kematian
  ADD COLUMN IF NOT EXISTS pusat_catatan_verifikasi TEXT;

COMMENT ON COLUMN dana_kematian.pusat_catatan_verifikasi IS 'Catatan hasil verifikasi Pusat (alasan pengembalian/penolakan, dsb.)';

-- =====================================================
-- 2. KONFIGURASI DINAMIS DANA KEMATIAN (+ RIWAYAT)
-- =====================================================

CREATE TABLE IF NOT EXISTS dana_kematian_config (
  key TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  value JSONB NOT NULL,
  description TEXT,
  updated_by VARCHAR(255),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS dana_kematian_config_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL,
  value_sebelum JSONB,
  value_setelah JSONB NOT NULL,
  updated_by VARCHAR(255),
  catatan TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_dakem_config_history_key
  ON dana_kematian_config_history(key, created_at DESC);

COMMENT ON TABLE dana_kematian_config IS 'Konfigurasi Dana Kematian yang dikelola admin pusat (batas kedaluwarsa, dokumen wajib, dll)';
COMMENT ON TABLE dana_kematian_config_history IS 'Riwayat perubahan konfigurasi Dana Kematian (audit trail)';

-- Seed nilai awal — sesuai SKPP yang berlaku saat ini:
-- batas maksimal 4 tahun sejak tanggal meninggal.
-- (ON CONFLICT DO NOTHING: tidak menimpa nilai yang sudah diatur admin)
INSERT INTO dana_kematian_config (key, label, value, description) VALUES
  (
    'max_death_claim_period_years',
    'Batas Maksimal Pengajuan (Tahun)',
    '4'::jsonb,
    'Selisih tepat N tahun sejak tanggal meninggal masih memenuhi syarat; lebih dari itu tidak memenuhi syarat. Sumber: SKPP yang berlaku.'
  ),
  (
    'required_documents',
    'Dokumen Wajib Pengajuan',
    '{
      "file_sk_pensiun": true,
      "file_surat_kematian": true,
      "file_surat_pernyataan_ahli_waris": true,
      "file_kartu_keluarga": true,
      "file_e_ktp": true,
      "file_surat_nikah": true,
      "file_surat_keterangan": true,
      "file_dokumen_pendukung": false
    }'::jsonb,
    'Peta kolom file dokumen -> wajib (true) / opsional (false). Perubahan hanya memengaruhi gate submit baru; dokumen lama tidak dihapus.'
  )
ON CONFLICT (key) DO NOTHING;

-- =====================================================
-- 3. APPROVAL PERUBAHAN DATA ANGGOTA (EDIT / HAPUS)
-- =====================================================

DO $$ BEGIN
  CREATE TYPE anggota_perubahan_jenis_enum AS ENUM ('edit', 'hapus');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE anggota_perubahan_status_enum AS ENUM ('menunggu', 'disetujui', 'ditolak');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS anggota_perubahan (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  anggota_id UUID NOT NULL REFERENCES anggota(id) ON DELETE CASCADE,
  jenis anggota_perubahan_jenis_enum NOT NULL,

  status anggota_perubahan_status_enum NOT NULL DEFAULT 'menunggu',

  -- Snapshot data sebelum perubahan
  data_sebelum JSONB,
  -- Data usulan perubahan (payload PATCH untuk edit)
  data_usulan JSONB NOT NULL,

  -- Alasan pengajuan perubahan (dari pengaju)
  alasan TEXT,

  diajukan_oleh VARCHAR(255) NOT NULL,
  diajukan_pada TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  diputuskan_oleh VARCHAR(255),
  diputuskan_pada TIMESTAMPTZ,
  alasan_keputusan TEXT,

  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_anggota_perubahan_anggota
  ON anggota_perubahan(anggota_id, diajukan_pada DESC);
CREATE INDEX IF NOT EXISTS idx_anggota_perubahan_status
  ON anggota_perubahan(status);

COMMENT ON TABLE anggota_perubahan IS 'Usulan perubahan data anggota (edit/hapus) yang memerlukan persetujuan admin sebelum data utama diubah';
COMMENT ON COLUMN anggota_perubahan.data_sebelum IS 'Snapshot data anggota sebelum perubahan';
COMMENT ON COLUMN anggota_perubahan.data_usulan IS 'Payload usulan perubahan (edit)';
COMMENT ON COLUMN anggota_perubahan.diajukan_oleh IS 'ID user pengaju (Prisma User.id)';

-- =====================================================
-- 4. RIWAYAT MUTASI ANGGOTA ANTAR-CABANG (APPEND-ONLY)
-- =====================================================

CREATE TABLE IF NOT EXISTS anggota_mutasi (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  anggota_id UUID NOT NULL REFERENCES anggota(id) ON DELETE CASCADE,
  nik VARCHAR(25),

  cabang_asal VARCHAR(120),
  cabang_tujuan VARCHAR(120),
  kode_cabang_asal VARCHAR(20),
  kode_cabang_tujuan VARCHAR(20),

  tanggal_efektif DATE,

  diajukan_oleh VARCHAR(255),
  disetujui_oleh VARCHAR(255),
  alasan TEXT,

  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_anggota_mutasi_anggota
  ON anggota_mutasi(anggota_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_anggota_mutasi_tujuan
  ON anggota_mutasi(cabang_tujuan, tanggal_efektif DESC);

COMMENT ON TABLE anggota_mutasi IS 'Riwayat mutasi anggota antar-cabang — append-only, tidak diubah/dihapus saat anggota dimutasikan kembali';
COMMENT ON COLUMN anggota_mutasi.cabang_asal IS 'Nama cabang asal sebelum mutasi';
COMMENT ON COLUMN anggota_mutasi.cabang_tujuan IS 'Nama cabang tujuan setelah mutasi';
COMMENT ON COLUMN anggota_mutasi.tanggal_efektif IS 'Tanggal efektif mutasi';

-- =====================================================
-- END OF MIGRATION
-- =====================================================


-- =====================================================
-- FILE: 028_anggota_create_approval.sql
-- =====================================================

-- =====================================================
-- MIGRATION 028: Approval pembuatan anggota (Create)
-- =====================================================
-- Keputusan bisnis: Create anggota oleh non-admin juga
-- harus melalui persetujuan admin (selaras Edit/Hapus).
--
-- Menambahkan nilai 'create' pada enum jenis usulan.
-- Idempotent, tidak mengubah data lama.
-- =====================================================

ALTER TYPE anggota_perubahan_jenis_enum ADD VALUE IF NOT EXISTS 'create';

COMMENT ON TYPE anggota_perubahan_jenis_enum IS 'Jenis usulan perubahan data anggota: create (usulan anggota baru), edit, hapus';

-- Usulan 'create' belum memiliki baris anggota → anggota_id harus bisa NULL.
ALTER TABLE anggota_perubahan ALTER COLUMN anggota_id DROP NOT NULL;

-- Riwayat usulan tidak ikut terhapus bila baris anggota dihapus secara fisik.
ALTER TABLE anggota_perubahan DROP CONSTRAINT IF EXISTS anggota_perubahan_anggota_id_fkey;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'anggota_perubahan_anggota_id_fkey'
  ) THEN
    ALTER TABLE anggota_perubahan
      ADD CONSTRAINT anggota_perubahan_anggota_id_fkey
      FOREIGN KEY (anggota_id) REFERENCES anggota(id) ON DELETE SET NULL;
  END IF;
END $$;

COMMENT ON COLUMN anggota_perubahan.anggota_id IS 'Anggota terkait — NULL untuk usulan create (anggota belum dibuat)';

-- =====================================================
-- END OF MIGRATION
-- =====================================================


-- =====================================================
-- FILE: 029_create_pengajuan_mutasi_cabang.sql
-- =====================================================

-- =====================================================
-- MIGRATION 029: PENGAJUAN MUTASI CABANG (SELF-SERVICE ANGGOTA)
-- =====================================================
-- Fitur: Anggota mengajukan mutasi cabang melalui form pengajuan.
-- Alur:  menunggu -> diverifikasi_pc -> disetujui_pp
--                              \-> ditolak (terminal)
--                              \-> dibatalkan (terminal, oleh pengaju/PC/PP)
--
-- Dokumen mutasi cukup nomor + tanggal (tanpa upload file).
-- Data pengajuan selalu terikat ke akun anggota yang login (anggota_id
-- di-resolve server-side dari user_id, bukan input manual).
-- =====================================================

DO $$ BEGIN
  CREATE TYPE pengajuan_mutasi_status_enum AS ENUM (
    'menunggu',
    'diverifikasi_pc',
    'disetujui_pp',
    'ditolak',
    'dibatalkan'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS pengajuan_mutasi_cabang (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Relasi & identitas pengaju (snapshot agar tahan terhadap perubahan data induk)
  anggota_id UUID NOT NULL REFERENCES anggota(id) ON DELETE CASCADE,
  diajukan_oleh VARCHAR(255) NOT NULL,
  nik VARCHAR(25),
  nama_anggota VARCHAR(255),
  cabang_asal VARCHAR(120),
  kode_cabang_asal VARCHAR(20),

  -- Data dokumen mutasi (sesuai kebutuhan: cukup nomor + tanggal, tanpa upload)
  tanggal_mulai_mutasi DATE NOT NULL,
  nomor_dokumen_mutasi VARCHAR(255) NOT NULL,
  tanggal_dokumen_mutasi DATE NOT NULL,

  -- Status & workflow (dikembangkan untuk verifikasi admin/PC/PP)
  status pengajuan_mutasi_status_enum NOT NULL DEFAULT 'menunggu',
  catatan_pengaju TEXT,

  -- Tahap verifikasi PC
  diverifikasi_oleh VARCHAR(255),
  diverifikasi_pada TIMESTAMPTZ,
  catatan_verifikasi TEXT,

  -- Keputusan akhir (PP/admin)
  diputuskan_oleh VARCHAR(255),
  diputuskan_pada TIMESTAMPTZ,
  alasan_keputusan TEXT,

  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- Validasi integritas tanggal dokumen: dokumen diterbitkan sebelum/pada tanggal efektif.
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'pengajuan_mutasi_tanggal_order'
  ) THEN
    ALTER TABLE pengajuan_mutasi_cabang
      ADD CONSTRAINT pengajuan_mutasi_tanggal_order
      CHECK (tanggal_dokumen_mutasi <= tanggal_mulai_mutasi);
  END IF;
END $$;

-- Nomor dokumen tidak boleh kosong.
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'pengajuan_mutasi_nomor_tidak_kosong'
  ) THEN
    ALTER TABLE pengajuan_mutasi_cabang
      ADD CONSTRAINT pengajuan_mutasi_nomor_tidak_kosong
      CHECK (length(btrim(nomor_dokumen_mutasi)) >= 3);
  END IF;
END $$;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_pengajuan_mutasi_anggota
  ON pengajuan_mutasi_cabang(anggota_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pengajuan_mutasi_status
  ON pengajuan_mutasi_cabang(status);
CREATE INDEX IF NOT EXISTS idx_pengajuan_mutasi_pengaju
  ON pengajuan_mutasi_cabang(diajukan_oleh, created_at DESC);

-- Hanya satu pengajuan aktif (menunggu / diverifikasi_pc) per anggota.
CREATE UNIQUE INDEX IF NOT EXISTS uq_pengajuan_mutasi_aktif_per_anggota
  ON pengajuan_mutasi_cabang(anggota_id)
  WHERE status IN ('menunggu', 'diverifikasi_pc');

-- Nomor dokumen unik untuk pengajuan yang belum ditolak/dibatalkan.
CREATE UNIQUE INDEX IF NOT EXISTS uq_pengajuan_mutasi_nomor_aktif
  ON pengajuan_mutasi_cabang(lower(btrim(nomor_dokumen_mutasi)))
  WHERE status IN ('menunggu', 'diverifikasi_pc', 'disetujui_pp');

-- Updated_at trigger (fungsi dibuat di migration 001; recreate agar idempotent).
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc', now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'update_pengajuan_mutasi_cabang_updated_at'
  ) THEN
    CREATE TRIGGER update_pengajuan_mutasi_cabang_updated_at
    BEFORE UPDATE ON pengajuan_mutasi_cabang
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  END IF;
END $$;

-- Akses data hanya lewat API (service role). Frontend tidak query langsung.
ALTER TABLE pengajuan_mutasi_cabang ENABLE ROW LEVEL SECURITY;

-- Comments
COMMENT ON TABLE pengajuan_mutasi_cabang IS 'Pengajuan mutasi cabang yang diajukan anggota secara mandiri (self-service)';
COMMENT ON COLUMN pengajuan_mutasi_cabang.anggota_id IS 'Anggota yang mengajukan mutasi (di-resolve server-side dari akun login)';
COMMENT ON COLUMN pengajuan_mutasi_cabang.diajukan_oleh IS 'ID user pengaju (Prisma User.id)';
COMMENT ON COLUMN pengajuan_mutasi_cabang.nik IS 'Snapshot NIK anggota saat pengajuan';
COMMENT ON COLUMN pengajuan_mutasi_cabang.nama_anggota IS 'Snapshot nama anggota saat pengajuan';
COMMENT ON COLUMN pengajuan_mutasi_cabang.cabang_asal IS 'Snapshot nama cabang asal anggota saat pengajuan';
COMMENT ON COLUMN pengajuan_mutasi_cabang.kode_cabang_asal IS 'Snapshot kode cabang asal anggota saat pengajuan';
COMMENT ON COLUMN pengajuan_mutasi_cabang.tanggal_mulai_mutasi IS 'Tanggal efektif mulai berlakunya mutasi';
COMMENT ON COLUMN pengajuan_mutasi_cabang.nomor_dokumen_mutasi IS 'Nomor surat/dokumen resmi mutasi';
COMMENT ON COLUMN pengajuan_mutasi_cabang.tanggal_dokumen_mutasi IS 'Tanggal diterbitkannya surat/dokumen mutasi';
COMMENT ON COLUMN pengajuan_mutasi_cabang.status IS 'Status pengajuan: menunggu, diverifikasi_pc, disetujui_pp, ditolak, dibatalkan';

-- =====================================================
-- END OF MIGRATION
-- =====================================================


-- =====================================================
-- FILE: 030_add_cabang_tujuan_pengajuan_mutasi.sql
-- =====================================================

-- =====================================================
-- MIGRATION 030: PENGAJUAN MUTASI CABANG — CABANG TUJUAN
-- =====================================================
-- Penyesuaian: fitur Mutasi Cabang menjadi fitur pengurus/admin.
-- Pengaju memilih anggota (NIK) dan menentukan cabang tujuan.
-- =====================================================

ALTER TABLE pengajuan_mutasi_cabang
  ADD COLUMN IF NOT EXISTS cabang_tujuan VARCHAR(120);

ALTER TABLE pengajuan_mutasi_cabang
  ADD COLUMN IF NOT EXISTS kode_cabang_tujuan VARCHAR(20);

CREATE INDEX IF NOT EXISTS idx_pengajuan_mutasi_tujuan
  ON pengajuan_mutasi_cabang(cabang_tujuan);

COMMENT ON COLUMN pengajuan_mutasi_cabang.cabang_tujuan IS 'Nama cabang tujuan mutasi (dipilih pengurus/admin)';
COMMENT ON COLUMN pengajuan_mutasi_cabang.kode_cabang_tujuan IS 'Kode cabang tujuan mutasi (jika tersedia pada master cabang)';

-- =====================================================
-- END OF MIGRATION
-- =====================================================


-- =====================================================
-- FILE: 031_create_anggota_kematian.sql
-- =====================================================

-- =====================================================
-- MIGRATION 031: Entry Data Karyawan Meninggal Dunia
-- =====================================================
-- Registrasi fakta kematian anggota (satu baris per anggota) sebagai
-- single source of truth di level anggota.
--
-- Latar belakang (docs/entry-meninggal-dunia-audit.md):
--  - anggota.status_anggota sudah punya nilai 'meninggal', tetapi tanggal
--    meninggal & surat kematian hanya tersimpan per pengajuan di
--    dana_kematian (snapshot), bukan sebagai fakta level anggota.
--  - Modul Dana Kematian TIDAK diubah oleh migration ini; kolom
--    tanggal_meninggal / file_surat_kematian di dana_kematian tetap
--    dipertahankan sebagai snapshot per pengajuan.
--
-- Alur integrasi:
--  - Entry kematian  -> INSERT anggota_kematian + sinkronisasi
--                       anggota.status_anggota = 'meninggal'.
--  - Pengajuan Dakem -> prefill dari anggota_kematian (reuse data &
--                       dokumen, tanpa upload ulang).
--  - Entry kematian TIDAK PERNAH membuat baris dana_kematian.
--
-- Migration ini idempotent dan additive — tidak mengubah data lama.
-- =====================================================

CREATE TABLE IF NOT EXISTS anggota_kematian (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Relasi 1:1 ke anggota — UNIQUE memastikan satu fakta kematian per anggota
  anggota_id UUID NOT NULL UNIQUE REFERENCES anggota(id) ON DELETE CASCADE,

  -- Fakta kematian
  tanggal_meninggal DATE NOT NULL,
  file_surat_kematian TEXT,

  -- Metadata internal (nama file asli, catatan, dsb. — bukan field form)
  metadata JSONB DEFAULT '{}'::jsonb,

  -- Audit
  dicatat_oleh VARCHAR(255),
  dicatat_pada TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_anggota_kematian_tanggal
  ON anggota_kematian(tanggal_meninggal DESC);

CREATE INDEX IF NOT EXISTS idx_anggota_kematian_dicatat
  ON anggota_kematian(dicatat_oleh);

-- Soft delete index (pola tabel bisnis lain)
CREATE INDEX IF NOT EXISTS idx_anggota_kematian_not_deleted
  ON anggota_kematian(id)
  WHERE deleted_at IS NULL;

-- updated_at trigger (fungsi didefinisikan pada migration 001)
DROP TRIGGER IF EXISTS trg_anggota_kematian_updated_at ON anggota_kematian;
CREATE TRIGGER trg_anggota_kematian_updated_at
  BEFORE UPDATE ON anggota_kematian
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- RLS: akses data selalu lewat Next.js API (service role) — pola migration 027
ALTER TABLE anggota_kematian ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE anggota_kematian IS
  'Registrasi fakta kematian anggota (satu baris per anggota). Single source of truth '
  'tanggal meninggal & surat kematian di level anggota; pengajuan Dana Kematian tetap '
  'menyimpan snapshot per pengajuan pada tabel dana_kematian.';

COMMENT ON COLUMN anggota_kematian.anggota_id IS 'Relasi 1:1 ke anggota (UNIQUE — satu fakta kematian per anggota)';
COMMENT ON COLUMN anggota_kematian.tanggal_meninggal IS 'Tanggal anggota meninggal dunia';
COMMENT ON COLUMN anggota_kematian.file_surat_kematian IS 'URL dokumen surat kematian (bucket anggota, folder surat-kematian) — opsional saat entry';
COMMENT ON COLUMN anggota_kematian.dicatat_oleh IS 'ID user yang mencatat (Prisma User.id)';

-- =====================================================
-- END OF MIGRATION
-- =====================================================


-- =====================================================
-- FILE: 032_create_pengakhiran_keanggotaan.sql
-- =====================================================

-- =====================================================
-- MIGRATION 032: PENGAKHIRAN KEANGGOTAAN
-- =====================================================
-- Fitur: mencatat anggota yang berhenti menjadi anggota (pengakhiran
-- keanggotaan) melalui pengajuan + verifikasi PC + persetujuan PP.
--
-- Latar belakang (docs/pengakhiran-keanggotaan-audit.md):
--  - `status_anggota` adalah PERAN KELUARGA (pegawai/istri/suami/anak/
--    meninggal) dan enum-nya DIPAKAI BERSAMA dengan `dana_kematian`
--    → TIDAK diubah.
--  - Belum ada representasi "anggota berhenti" di level anggota.
--
-- Keputusan bisnis yang diterapkan:
--  1. Workflow 2 tahap: menunggu -> diverifikasi_pc -> disetujui_pp
--     (ditolak / dibatalkan = terminal).
--  2. Alasan: mengundurkan_diri, diberhentikan, lainnya
--     (nilai "pensiun" tidak dipakai — mayoritas anggota adalah pensiunan).
--  3. status_keanggotaan_enum menyertakan 'non_aktif' (untuk skorsing
--     sementara di masa depan); modul ini hanya menetapkan 'berhenti'.
--  4. Status diterapkan langsung saat disetujui (bukan scheduled).
--  5. Dokumen pendukung opsional.
--  6. Blokir bila ada pengajuan Dana Kematian / Mutasi Cabang berjalan
--     (divalidasi di API, bukan constraint).
--  7. Tanpa reaktivasi otomatis.
--  8. Tanggal efektif berhenti tidak boleh di masa depan (divalidasi API).
--
-- Migration ini idempotent dan additive — tidak mengubah data lama.
-- =====================================================

-- =====================================================
-- 1. STATUS KEANGGOTAAN (SIKLUS HIDUP) DI TABEL anggota
-- =====================================================

DO $$ BEGIN
  CREATE TYPE status_keanggotaan_enum AS ENUM ('aktif', 'non_aktif', 'berhenti');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Baris lama otomatis menjadi 'aktif' — tidak perlu backfill manual.
ALTER TABLE anggota
  ADD COLUMN IF NOT EXISTS status_keanggotaan status_keanggotaan_enum
  NOT NULL DEFAULT 'aktif';

CREATE INDEX IF NOT EXISTS idx_anggota_status_keanggotaan
  ON anggota(status_keanggotaan);

COMMENT ON COLUMN anggota.status_keanggotaan IS
  'SIKLUS HIDUP KEANGGOTAAN: aktif (anggota aktif), non_aktif (skorsing sementara), '
  'berhenti (pengakhiran keanggotaan — lihat tabel pengakhiran_keanggotaan). '
  'Terpisah dari status_anggota (peran keluarga) & kategori_anggota (tier).';

-- =====================================================
-- 2. ENUM ALASAN & STATUS PENGAJUAN
-- =====================================================

DO $$ BEGIN
  CREATE TYPE alasan_pengakhiran_enum AS ENUM
    ('mengundurkan_diri', 'diberhentikan', 'lainnya');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE pengakhiran_status_enum AS ENUM
    ('menunggu', 'diverifikasi_pc', 'disetujui_pp', 'ditolak', 'dibatalkan');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- =====================================================
-- 3. TABEL PENGAKHIRAN KEANGGOTAAN
-- =====================================================

CREATE TABLE IF NOT EXISTS pengakhiran_keanggotaan (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Relasi ke anggota; data anggota TIDAK dihapus saat berhenti.
  anggota_id UUID NOT NULL REFERENCES anggota(id) ON DELETE CASCADE,

  -- Snapshot identitas (tahan terhadap perubahan data induk) + pelaku
  diajukan_oleh VARCHAR(255) NOT NULL,
  nik VARCHAR(25),
  nama_anggota VARCHAR(255),
  nama_cabang VARCHAR(120),
  kode_cabang VARCHAR(20),

  -- Fakta pengakhiran
  alasan alasan_pengakhiran_enum NOT NULL,
  -- Wajib diisi bila alasan = 'lainnya' (divalidasi di API agar pesan jelas).
  keterangan_alasan TEXT,
  tanggal_efektif_berhenti DATE NOT NULL,
  nomor_dokumen VARCHAR(255) NOT NULL,
  tanggal_dokumen DATE NOT NULL,
  keterangan TEXT,
  -- URL dokumen pendukung (bucket anggota / folder surat-pengakhiran) — opsional.
  file_dokumen_pendukung TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,

  -- Workflow (pola pengajuan_mutasi_cabang)
  status pengakhiran_status_enum NOT NULL DEFAULT 'menunggu',
  catatan_pengaju TEXT,

  -- Tahap verifikasi PC
  diverifikasi_oleh VARCHAR(255),
  diverifikasi_pada TIMESTAMPTZ,
  catatan_verifikasi TEXT,

  -- Keputusan akhir (PP/pusat)
  diputuskan_oleh VARCHAR(255),
  diputuskan_pada TIMESTAMPTZ,
  alasan_keputusan TEXT,

  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  deleted_at TIMESTAMPTZ
);

-- =====================================================
-- 4. CONSTRAINT
-- =====================================================

-- Dokumen diterbitkan sebelum/pada tanggal efektif berhenti.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'pengakhiran_tanggal_order') THEN
    ALTER TABLE pengakhiran_keanggotaan
      ADD CONSTRAINT pengakhiran_tanggal_order
      CHECK (tanggal_dokumen <= tanggal_efektif_berhenti);
  END IF;
END $$;

-- Nomor dokumen tidak boleh kosong.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'pengakhiran_nomor_tidak_kosong') THEN
    ALTER TABLE pengakhiran_keanggotaan
      ADD CONSTRAINT pengakhiran_nomor_tidak_kosong
      CHECK (length(btrim(nomor_dokumen)) >= 3);
  END IF;
END $$;

-- =====================================================
-- 5. INDEXES
-- =====================================================

CREATE INDEX IF NOT EXISTS idx_pengakhiran_anggota
  ON pengakhiran_keanggotaan(anggota_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pengakhiran_status
  ON pengakhiran_keanggotaan(status);
CREATE INDEX IF NOT EXISTS idx_pengakhiran_tanggal_efektif
  ON pengakhiran_keanggotaan(tanggal_efektif_berhenti DESC);
CREATE INDEX IF NOT EXISTS idx_pengakhiran_not_deleted
  ON pengakhiran_keanggotaan(id)
  WHERE deleted_at IS NULL;

-- Satu pengajuan aktif (menunggu / diverifikasi_pc) per anggota.
CREATE UNIQUE INDEX IF NOT EXISTS uq_pengakhiran_aktif_per_anggota
  ON pengakhiran_keanggotaan(anggota_id)
  WHERE status IN ('menunggu', 'diverifikasi_pc');

-- Satu pengakhiran final (disetujui) per anggota.
CREATE UNIQUE INDEX IF NOT EXISTS uq_pengakhiran_final_per_anggota
  ON pengakhiran_keanggotaan(anggota_id)
  WHERE status = 'disetujui_pp' AND deleted_at IS NULL;

-- Nomor dokumen unik untuk pengajuan yang belum ditolak/dibatalkan.
CREATE UNIQUE INDEX IF NOT EXISTS uq_pengakhiran_nomor_aktif
  ON pengakhiran_keanggotaan(lower(btrim(nomor_dokumen)))
  WHERE status IN ('menunggu', 'diverifikasi_pc', 'disetujui_pp');

-- =====================================================
-- 6. TRIGGER & RLS
-- =====================================================

-- update_updated_at_column() didefinisikan pada migration 001/029.
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc', now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_pengakhiran_updated_at ON pengakhiran_keanggotaan;
CREATE TRIGGER trg_pengakhiran_updated_at
  BEFORE UPDATE ON pengakhiran_keanggotaan
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Akses data hanya lewat Next.js API (service role) — pola migration 027/029/031.
ALTER TABLE pengakhiran_keanggotaan ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- 7. COMMENTS
-- =====================================================

COMMENT ON TABLE pengakhiran_keanggotaan IS
  'Pengajuan & riwayat pengakhiran keanggotaan (anggota berhenti). '
  'Satu pengajuan aktif & satu pengakhiran final per anggota (partial unique index). '
  'Data anggota tidak dihapus; status anggota.status_keanggotaan diset "berhenti" saat disetujui.';

COMMENT ON COLUMN pengakhiran_keanggotaan.anggota_id IS 'Anggota yang diajukan berhenti (relasi ke anggota; data tidak dihapus)';
COMMENT ON COLUMN pengakhiran_keanggotaan.diajukan_oleh IS 'ID user pengaju (Prisma User.id)';
COMMENT ON COLUMN pengakhiran_keanggotaan.nik IS 'Snapshot NIK anggota saat pengajuan';
COMMENT ON COLUMN pengakhiran_keanggotaan.nama_anggota IS 'Snapshot nama anggota saat pengajuan';
COMMENT ON COLUMN pengakhiran_keanggotaan.nama_cabang IS 'Snapshot nama cabang anggota saat pengajuan';
COMMENT ON COLUMN pengakhiran_keanggotaan.kode_cabang IS 'Snapshot kode cabang anggota saat pengajuan';
COMMENT ON COLUMN pengakhiran_keanggotaan.alasan IS 'Alasan berhenti: mengundurkan_diri, diberhentikan, lainnya';
COMMENT ON COLUMN pengakhiran_keanggotaan.keterangan_alasan IS 'Penjelasan wajib bila alasan = lainnya';
COMMENT ON COLUMN pengakhiran_keanggotaan.tanggal_efektif_berhenti IS 'Tanggal efektif anggota berhenti (tidak boleh di masa depan)';
COMMENT ON COLUMN pengakhiran_keanggotaan.nomor_dokumen IS 'Nomor surat/dokumen resmi pengakhiran keanggotaan';
COMMENT ON COLUMN pengakhiran_keanggotaan.tanggal_dokumen IS 'Tanggal diterbitkannya dokumen pengakhiran';
COMMENT ON COLUMN pengakhiran_keanggotaan.file_dokumen_pendukung IS 'URL dokumen pendukung (bucket anggota / surat-pengakhiran) — opsional';
COMMENT ON COLUMN pengakhiran_keanggotaan.status IS 'Status pengajuan: menunggu, diverifikasi_pc, disetujui_pp, ditolak, dibatalkan';

-- =====================================================
-- END OF MIGRATION
-- =====================================================


-- =====================================================
-- FILE: 033_create_anggota_kepengurusan.sql
-- =====================================================

-- =====================================================
-- MIGRATION 033: PERUBAHAN KEPENGURUSAN
-- =====================================================
-- Fitur: mencatat perubahan posisi/jabatan kepengurusan anggota
-- (angkat, pindah, berhentikan) melalui pengajuan + verifikasi PC +
-- persetujuan PP, lengkap dengan periode, tanggal mulai/selesai jabatan,
-- dan nomor/tanggal/file SK pengangkatan.
--
-- Latar belakang (docs/perubahan-kepengurusan-audit.md):
--  - `anggota.posisi_kepengurusan` hanya VARCHAR free text (default 'Anggota'),
--    tanpa histori, periode, maupun SK.
--  - Form existing hanya mengenal 'anggota'/'pengurus'; tabel menampilkan
--    'Ketua'/'Wakil Ketua'/dst — mismatch.
--
-- Keputusan yang diterapkan:
--  1. Workflow 2 tahap (pola migration 032):
--     menunggu -> diverifikasi_pc -> disetujui_pp
--     (ditolak / dibatalkan = terminal). Admin boleh jalur cepat (self-approved).
--  2. `anggota.posisi_kepengurusan` tetap menjadi "posisi saat ini" dan
--     di-sinkronkan IDEMPOTENT saat disetujui. Status anggota/keanggotaan/
--     kategori TIDAK diubah oleh modul ini.
--  3. Histori jabatan append-only — data lama tidak dihapus.
--  4. Model tunggal: satu jabatan aktif (selain 'Anggota') per anggota.
--
-- Migration ini idempotent & additive — tidak mengubah data lama.
-- =====================================================

-- =====================================================
-- 1. ENUM JENIS & STATUS
-- =====================================================

DO $$ BEGIN
  CREATE TYPE kepengurusan_jenis_enum AS ENUM ('angkat', 'pindah', 'berhentikan');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE kepengurusan_status_enum AS ENUM
    ('menunggu', 'diverifikasi_pc', 'disetujui_pp', 'ditolak', 'dibatalkan');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- =====================================================
-- 2. TABEL RIWAYAT / PENGAJUAN KEPENGURUSAN
-- =====================================================

CREATE TABLE IF NOT EXISTS anggota_kepengurusan (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Relasi ke anggota; data anggota TIDAK dihapus.
  anggota_id UUID NOT NULL REFERENCES anggota(id) ON DELETE CASCADE,

  -- Snapshot identitas (tahan terhadap perubahan data induk) + pelaku
  diajukan_oleh VARCHAR(255) NOT NULL,
  nik VARCHAR(25),
  nama_anggota VARCHAR(255),
  nama_cabang VARCHAR(120),
  kode_cabang VARCHAR(20),

  -- Fakta jabatan
  jenis kepengurusan_jenis_enum NOT NULL,
  jabatan VARCHAR(120) NOT NULL,           -- nilai kanonik, mis. 'Sekretaris'
  jabatan_sebelumnya VARCHAR(120),         -- posisi sebelum perubahan
  periode VARCHAR(50),                     -- opsional, mis. '2025-2030'
  tanggal_mulai DATE NOT NULL,
  tanggal_selesai DATE,                    -- NULL = jabatan terbuka/aktif
  nomor_sk VARCHAR(255) NOT NULL,
  tanggal_sk DATE NOT NULL,
  file_sk TEXT,                            -- URL dokumen SK (bucket anggota / sk-pengangkatan)
  keterangan TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,

  -- Workflow (pola pengakhiran_keanggotaan / migration 032)
  status kepengurusan_status_enum NOT NULL DEFAULT 'menunggu',
  catatan_pengaju TEXT,

  -- Tahap verifikasi PC
  diverifikasi_oleh VARCHAR(255),
  diverifikasi_pada TIMESTAMPTZ,
  catatan_verifikasi TEXT,

  -- Keputusan akhir (PP/pusat)
  diputuskan_oleh VARCHAR(255),
  diputuskan_pada TIMESTAMPTZ,
  alasan_keputusan TEXT,

  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  deleted_at TIMESTAMPTZ
);

-- =====================================================
-- 3. CONSTRAINT
-- =====================================================

-- Tanggal SK tidak melewati tanggal mulai jabatan.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'kepengurusan_tanggal_order') THEN
    ALTER TABLE anggota_kepengurusan
      ADD CONSTRAINT kepengurusan_tanggal_order
      CHECK (tanggal_sk <= tanggal_mulai);
  END IF;
END $$;

-- Bila tanggal selesai diisi, harus setelah tanggal mulai.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'kepengurusan_selesai_setelah_mulai') THEN
    ALTER TABLE anggota_kepengurusan
      ADD CONSTRAINT kepengurusan_selesai_setelah_mulai
      CHECK (tanggal_selesai IS NULL OR tanggal_selesai > tanggal_mulai);
  END IF;
END $$;

-- Nomor SK tidak boleh kosong.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'kepengurusan_nomor_tidak_kosong') THEN
    ALTER TABLE anggota_kepengurusan
      ADD CONSTRAINT kepengurusan_nomor_tidak_kosong
      CHECK (length(btrim(nomor_sk)) >= 3);
  END IF;
END $$;

-- =====================================================
-- 4. INDEXES
-- =====================================================

CREATE INDEX IF NOT EXISTS idx_kepengurusan_anggota
  ON anggota_kepengurusan(anggota_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_kepengurusan_status
  ON anggota_kepengurusan(status);
CREATE INDEX IF NOT EXISTS idx_kepengurusan_not_deleted
  ON anggota_kepengurusan(id)
  WHERE deleted_at IS NULL;

-- Satu pengajuan aktif (menunggu / diverifikasi_pc) per anggota.
CREATE UNIQUE INDEX IF NOT EXISTS uq_kepengurusan_aktif_pengajuan_per_anggota
  ON anggota_kepengurusan(anggota_id)
  WHERE status IN ('menunggu', 'diverifikasi_pc') AND deleted_at IS NULL;

-- Satu jabatan aktif final (selain 'Anggota') per anggota — model tunggal.
CREATE UNIQUE INDEX IF NOT EXISTS uq_kepengurusan_jabatan_aktif_per_anggota
  ON anggota_kepengurusan(anggota_id)
  WHERE status = 'disetujui_pp'
    AND tanggal_selesai IS NULL
    AND jabatan <> 'Anggota'
    AND deleted_at IS NULL;

-- Nomor SK unik antar pengajuan/final yang belum ditolak/dibatalkan.
CREATE UNIQUE INDEX IF NOT EXISTS uq_kepengurusan_nomor_aktif
  ON anggota_kepengurusan(lower(btrim(nomor_sk)))
  WHERE status IN ('menunggu', 'diverifikasi_pc', 'disetujui_pp') AND deleted_at IS NULL;

-- =====================================================
-- 5. TRIGGER & RLS
-- =====================================================

-- update_updated_at_column() didefinisikan pada migration 001/032.
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc', now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_kepengurusan_updated_at ON anggota_kepengurusan;
CREATE TRIGGER trg_kepengurusan_updated_at
  BEFORE UPDATE ON anggota_kepengurusan
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Akses data hanya lewat Next.js API (service role) — pola migration 027/029/032.
ALTER TABLE anggota_kepengurusan ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- 6. COMMENTS
-- =====================================================

COMMENT ON TABLE anggota_kepengurusan IS
  'Pengajuan & riwayat perubahan jabatan kepengurusan anggota (angkat/pindah/berhentikan). '
  'Saat disetujui, anggota.posisi_kepengurusan di-sinkronkan (idempotent). '
  'Status anggota/keanggotaan/kategori TIDAK diubah oleh modul ini.';
COMMENT ON COLUMN anggota_kepengurusan.anggota_id IS 'Anggota yang diubah jabatannya (data tidak dihapus)';
COMMENT ON COLUMN anggota_kepengurusan.diajukan_oleh IS 'ID user pengaju (Prisma User.id)';
COMMENT ON COLUMN anggota_kepengurusan.jenis IS 'Jenis perubahan: angkat, pindah, berhentikan';
COMMENT ON COLUMN anggota_kepengurusan.jabatan IS 'Jabatan tujuan/nilai kanonik (mis. Ketua, Sekretaris, Anggota)';
COMMENT ON COLUMN anggota_kepengurusan.jabatan_sebelumnya IS 'Snapshot posisi_kepengurusan sebelum perubahan';
COMMENT ON COLUMN anggota_kepengurusan.periode IS 'Periode/masa jabatan (teks bebas, opsional)';
COMMENT ON COLUMN anggota_kepengurusan.tanggal_mulai IS 'Tanggal mulai berlaku jabatan';
COMMENT ON COLUMN anggota_kepengurusan.tanggal_selesai IS 'Tanggal berakhir jabatan (NULL = jabatan terbuka)';
COMMENT ON COLUMN anggota_kepengurusan.nomor_sk IS 'Nomor SK pengangkatan/pemberhentian';
COMMENT ON COLUMN anggota_kepengurusan.tanggal_sk IS 'Tanggal SK diterbitkan (<= tanggal_mulai)';
COMMENT ON COLUMN anggota_kepengurusan.file_sk IS 'URL dokumen SK (bucket anggota / folder sk-pengangkatan) — opsional';
COMMENT ON COLUMN anggota_kepengurusan.status IS 'Status pengajuan: menunggu, diverifikasi_pc, disetujui_pp, ditolak, dibatalkan';

-- =====================================================
-- END OF MIGRATION
-- =====================================================



-- =====================================================
-- FILE: 034_add_alasan_pemberhentian.sql
-- =====================================================

-- =====================================================
-- MIGRATION 034: ALASAN PEMBERHENTIAN PENGURUS
-- =====================================================
-- Fitur: menu Pemberhentian Pengurus (docs/pemberhentian-pengurus-audit.md).
-- Menambah alasan terstruktur pada baris jenis='berhentikan' di tabel
-- anggota_kepengurusan (migration 033). TIDAK ada tabel baru — mekanisme
-- perubahan kepengurusan existing dipakai ulang sepenuhnya.
--
-- Keputusan yang diterapkan (default rekomendasi audit §13):
--  - Q1 enum alasan: habis_masa_jabatan, mengundurkan_diri, diberhentikan, lainnya
--  - Q2 keterangan_alasan wajib bila 'lainnya' (divalidasi di API/form)
--  - Q3 dokumen SK wajib bila 'diberhentikan' (divalidasi di API/form)
--
-- Migration ini idempotent & additive — tidak mengubah data lama.
-- =====================================================

-- =====================================================
-- 1. ENUM ALASAN PEMBERHENTIAN
-- =====================================================

DO $$ BEGIN
  CREATE TYPE alasan_pemberhentian_enum AS ENUM
    ('habis_masa_jabatan', 'mengundurkan_diri', 'diberhentikan', 'lainnya');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- =====================================================
-- 2. KOLOM TAMBAHAN (nullable → aman untuk data lama)
-- =====================================================

ALTER TABLE anggota_kepengurusan
  ADD COLUMN IF NOT EXISTS alasan_pemberhentian alasan_pemberhentian_enum;
ALTER TABLE anggota_kepengurusan
  ADD COLUMN IF NOT EXISTS keterangan_alasan TEXT;

-- =====================================================
-- 3. INDEX FILTER DAFTAR PER JENIS (menu Pemberhentian Pengurus)
-- =====================================================

CREATE INDEX IF NOT EXISTS idx_kepengurusan_jenis_status
  ON anggota_kepengurusan(jenis, status)
  WHERE deleted_at IS NULL;

-- =====================================================
-- 4. COMMENTS
-- =====================================================

COMMENT ON COLUMN anggota_kepengurusan.alasan_pemberhentian IS
  'Alasan pemberhentian pengurus — hanya relevan saat jenis=''berhentikan'' (nullable). '
  'Nilai: habis_masa_jabatan, mengundurkan_diri, diberhentikan, lainnya.';
COMMENT ON COLUMN anggota_kepengurusan.keterangan_alasan IS
  'Penjelasan alasan pemberhentian — wajib bila alasan_pemberhentian=''lainnya'' (divalidasi API).';

-- =====================================================
-- END OF MIGRATION
-- =====================================================


-- =====================================================
-- FILE: 035_create_penggantian_rekening.sql
-- =====================================================

-- =====================================================
-- MIGRATION 035: Penggantian Rekening Anggota (Keanggotaan)
-- =====================================================
-- Menu Keanggotaan → Penggantian Rekening.
--
-- 1) Kolom `nama_pemilik_rekening` pada `anggota` — mirror pemilik rekening
--    aktif (rekening aktif tetap single source of truth di tabel anggota).
-- 2) Tabel `anggota_rekening` (append-only) — menyimpan snapshot rekening
--    LAMA + rekening BARU setiap penggantian diterapkan, sehingga rekening
--    lama tidak pernah hilang (histori perubahan).
-- 3) Nilai enum `jenis='rekening'` pada `anggota_perubahan` agar usulan
--    penggantian rekening dapat dibedakan dari usulan edit umum.
--
-- Migration ini idempotent dan TIDAK mengubah/menghapus data lama.
-- Desain: docs/penggantian-rekening-audit.md
-- =====================================================

-- =====================================================
-- 1. KOLOM PEMILIK REKENING AKTIF PADA ANGGOTA
-- =====================================================

ALTER TABLE anggota
  ADD COLUMN IF NOT EXISTS nama_pemilik_rekening VARCHAR(255);

COMMENT ON COLUMN anggota.nama_pemilik_rekening IS
  'Nama pemilik rekening aktif (mirror penggantian rekening terakhir; mengikuti aturan wajib sama dengan nama anggota). Histori lengkap di tabel anggota_rekening.';

-- =====================================================
-- 2. HISTORI REKENING (APPEND-ONLY)
-- =====================================================

DO $$ BEGIN
  CREATE TYPE anggota_rekening_status_enum AS ENUM ('aktif', 'non_aktif');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS anggota_rekening (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  anggota_id UUID NOT NULL REFERENCES anggota(id) ON DELETE CASCADE,

  -- Snapshot rekening lama saat diganti (null bila anggota belum punya rekening)
  nama_bank_lama VARCHAR(100),
  norek_bank_lama VARCHAR(50),
  nama_pemilik_rekening_lama VARCHAR(255),

  -- Rekening baru (menjadi rekening aktif)
  kode_bank VARCHAR(10) REFERENCES master_bank(kode_bank) ON DELETE SET NULL,
  nama_bank VARCHAR(100) NOT NULL,
  norek_bank VARCHAR(50) NOT NULL,
  nama_pemilik_rekening VARCHAR(255) NOT NULL,
  status anggota_rekening_status_enum NOT NULL DEFAULT 'aktif',

  tanggal_efektif DATE NOT NULL,
  dokumen_pendukung TEXT,
  alasan TEXT,

  diajukan_oleh VARCHAR(255),
  disetujui_oleh VARCHAR(255),
  diputuskan_pada TIMESTAMPTZ,

  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_anggota_rekening_anggota
  ON anggota_rekening(anggota_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_anggota_rekening_status
  ON anggota_rekening(status);

-- Integritas: maksimal satu rekening aktif per anggota.
CREATE UNIQUE INDEX IF NOT EXISTS uq_anggota_rekening_aktif
  ON anggota_rekening(anggota_id) WHERE status = 'aktif';

COMMENT ON TABLE anggota_rekening IS
  'Histori penggantian rekening anggota — append-only. Rekening aktif tetap tersimpan pada tabel anggota; rekening lama disimpan di sini.';
COMMENT ON COLUMN anggota_rekening.nama_bank_lama IS 'Nama bank rekening lama (snapshot saat diganti)';
COMMENT ON COLUMN anggota_rekening.norek_bank_lama IS 'Nomor rekening lama (snapshot saat diganti)';
COMMENT ON COLUMN anggota_rekening.nama_pemilik_rekening_lama IS 'Nama pemilik rekening lama (snapshot saat diganti)';
COMMENT ON COLUMN anggota_rekening.status IS 'aktif = rekening yang berlaku saat ini; non_aktif = rekening historis';
COMMENT ON COLUMN anggota_rekening.tanggal_efektif IS 'Tanggal efektif penggantian rekening';
COMMENT ON COLUMN anggota_rekening.dokumen_pendukung IS 'URL dokumen pendukung (buku tabungan / bukti kepemilikan rekening)';
COMMENT ON COLUMN anggota_rekening.diajukan_oleh IS 'ID user pengaju (Prisma User.id)';
COMMENT ON COLUMN anggota_rekening.disetujui_oleh IS 'ID user penyetuju (Prisma User.id)';

-- =====================================================
-- 3. JENIS USULAN 'rekening' PADA APPROVAL ANGGOTA
-- =====================================================

ALTER TYPE anggota_perubahan_jenis_enum ADD VALUE IF NOT EXISTS 'rekening';

-- =====================================================
-- END OF MIGRATION
-- =====================================================


-- =====================================================
-- FILE: 036_create_audit_trail.sql
-- =====================================================

-- =====================================================
-- MIGRATION 036: CENTRALIZED AUDIT TRAIL (audit_log)
-- =====================================================
-- Latar belakang (docs/audit-trail-history-audit.md):
--  - Riwayat perubahan data sebelumnya tersebar & tidak lengkap:
--    anggota_history.changed_by selalu NULL (auth.uid() tidak dipakai),
--    master data & modul keuangan tidak punya history sama sekali,
--    batch_operation_log tidak pernah dipakai.
--  - Diperlukan satu mekanisme audit terpusat yang otomatis (trigger DB),
--    konsisten dengan transaksi, menyimpan old/new value, aktor + role,
--    modul asal, dan melakukan masking data sensitif.
--
-- Desain:
--  1) audit_log          — satu tabel audit untuk seluruh modul.
--  2) audit_table_config — daftar tabel yang diaudit + modul + kolom anggota
--                          + kolom yang dimasking/dikecualikan.
--  3) audit_log_row()    — trigger generik (INSERT/UPDATE/DELETE).
--  4) audit_attach_all() — memasang trigger ke semua tabel terdaftar.
--  5) Actor context dibaca dari header request (PostgREST `request.headers`):
--     x-app-user-id, x-app-user-name, x-app-user-role, x-app-reason, x-app-ip.
--
-- Migration ini ADDITIVE & idempotent — tidak mengubah data lama dan TIDAK
-- menghapus mekanisme history existing (anggota_history, audit_dana_kematian,
-- riwayat_proses_dakem, dst.) yang tetap dipakai sebagai domain history.
-- =====================================================

-- =====================================================
-- 1. TABEL AUDIT LOG TERPUSAT
-- =====================================================

CREATE TABLE IF NOT EXISTS audit_log (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  occurred_at     TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  -- Konteks aktivitas
  module          VARCHAR(50) NOT NULL,   -- keanggotaan, dana_kematian, keuangan, master_data, user_management
  table_name      VARCHAR(63) NOT NULL,   -- tabel fisik yang berubah
  entity_id       VARCHAR(64),            -- PK baris yang berubah
  anggota_id      UUID,                   -- opsional: penelusuran lintas tabel per anggota
  action          VARCHAR(20) NOT NULL,   -- CREATE | UPDATE | DELETE | RESTORE | APPROVE | REJECT | VERIFY | LOGIN | LOGOUT | OTHER

  -- Nilai data
  old_values      JSONB,                  -- kondisi SEBELUM (sudah dimasking)
  new_values      JSONB,                  -- kondisi SESUDAH (sudah dimasking)
  changed_fields  TEXT[],                 -- diff seluruh kolom yang berubah

  -- Pelaku (snapshot agar tetap terbaca walau user berubah/dihapus)
  actor_user_id   UUID,                   -- "User".id (Prisma); NULL = system
  actor_name      VARCHAR(255),
  actor_role_slug VARCHAR(50),
  reason          TEXT,

  -- Metadata teknis
  source          VARCHAR(20) NOT NULL DEFAULT 'api', -- api | job | system | migration
  ip_address      VARCHAR(45),
  user_agent      TEXT
);

CREATE INDEX IF NOT EXISTS idx_audit_log_time    ON audit_log(occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_actor   ON audit_log(actor_user_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_entity  ON audit_log(table_name, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_anggota ON audit_log(anggota_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_module  ON audit_log(module, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_action  ON audit_log(action);
CREATE INDEX IF NOT EXISTS idx_audit_log_changed ON audit_log USING GIN(changed_fields);

-- Akses hanya lewat Next.js API (service role) — pola migration 027/029/032.
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE audit_log IS
  'Audit trail terpusat seluruh modul SIPATEL (trigger-based). Menyimpan aktor, role, '
  'modul, aksi, nilai sebelum/sesudah (masked), dan diff per field.';

-- =====================================================
-- 2. KONFIGURASI AUDIT PER TABEL
-- =====================================================

CREATE TABLE IF NOT EXISTS audit_table_config (
  table_name      VARCHAR(63) PRIMARY KEY,
  module          VARCHAR(50) NOT NULL,
  anggota_column  VARCHAR(63),                        -- kolom FK anggota (untuk audit_log.anggota_id)
  mask_columns    TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],   -- kolom yang dimasking (mis. norek_bank)
  exclude_columns TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],   -- kolom yang tidak boleh dicatat (kredensial)
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  note            TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE audit_table_config ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE audit_table_config IS
  'Registry tabel yang diaudit oleh audit_log_row(): modul, kolom anggota, kolom masking/exclude.';

-- =====================================================
-- 3. SEED REGISTRY TABEL YANG DIAUDIT
-- =====================================================

INSERT INTO audit_table_config (table_name, module, anggota_column, mask_columns, exclude_columns, note)
VALUES
  -- Keanggotaan
  ('anggota',                  'keanggotaan',     'id',         ARRAY['norek_bank']::TEXT[], ARRAY[]::TEXT[], 'Data induk anggota'),
  ('anggota_kematian',         'keanggotaan',     'anggota_id', ARRAY[]::TEXT[],            ARRAY[]::TEXT[], 'Entry meninggal dunia'),
  ('anggota_kepengurusan',     'keanggotaan',     'anggota_id', ARRAY[]::TEXT[],            ARRAY[]::TEXT[], 'Perubahan kepengurusan'),
  ('anggota_mutasi',           'keanggotaan',     'anggota_id', ARRAY[]::TEXT[],            ARRAY[]::TEXT[], 'Riwayat mutasi cabang'),
  ('anggota_perubahan',        'keanggotaan',     'anggota_id', ARRAY[]::TEXT[],            ARRAY[]::TEXT[], 'Usulan approval perubahan anggota'),
  ('anggota_rekening',         'keanggotaan',     'anggota_id', ARRAY['norek_bank','norek_bank_lama']::TEXT[], ARRAY[]::TEXT[], 'Histori penggantian rekening (masking norek)'),
  ('pengakhiran_keanggotaan',  'keanggotaan',     'anggota_id', ARRAY[]::TEXT[],            ARRAY[]::TEXT[], 'Pengakhiran keanggotaan'),
  ('pengajuan_mutasi_cabang',  'keanggotaan',     'anggota_id', ARRAY[]::TEXT[],            ARRAY[]::TEXT[], 'Pengajuan mutasi cabang (self-service)'),

  -- Pewarisan NIK (event legal)
  ('nik_master',               'pewarisan_nik',   NULL,         ARRAY[]::TEXT[],            ARRAY[]::TEXT[], 'NIK eligible untuk pewarisan'),
  ('nik_kepemilikan',          'pewarisan_nik',   NULL,         ARRAY[]::TEXT[],            ARRAY[]::TEXT[], 'Kepemilikan NIK'),

  -- Dana Kematian
  ('dana_kematian',            'dana_kematian',   'anggota_id', ARRAY[]::TEXT[],            ARRAY[]::TEXT[], 'Pengajuan dana kematian'),
  ('dana_kematian_config',     'dana_kematian',   NULL,         ARRAY[]::TEXT[],            ARRAY[]::TEXT[], 'Konfigurasi dana kematian'),
  ('dokumen_kematian',         'dana_kematian',   NULL,         ARRAY[]::TEXT[],            ARRAY[]::TEXT[], 'Dokumen pengajuan dana kematian'),
  ('perhitungan_dana_kematian','dana_kematian',   NULL,         ARRAY[]::TEXT[],            ARRAY[]::TEXT[], 'Perhitungan dana kematian'),

  -- Pelayanan & Keuangan
  ('dana_sosial',              'pelayanan',       'anggota_id', ARRAY[]::TEXT[],            ARRAY[]::TEXT[], 'Dana sosial'),
  ('pembayaran_sumbangan',     'keuangan',        'anggota_id', ARRAY[]::TEXT[],            ARRAY[]::TEXT[], 'Pembayaran sumbangan/iuran'),
  ('arus_kas',                 'keuangan',        'anggota_id', ARRAY[]::TEXT[],            ARRAY[]::TEXT[], 'Arus kas'),
  ('laporan_periode',          'keuangan',        NULL,         ARRAY[]::TEXT[],            ARRAY[]::TEXT[], 'Laporan periode'),
  ('laporan_periode_dakem',    'keuangan',        NULL,         ARRAY[]::TEXT[],            ARRAY[]::TEXT[], 'Laporan periode dakem'),

  -- Master data
  ('master_cabang',            'master_data',     NULL,         ARRAY[]::TEXT[],            ARRAY[]::TEXT[], 'Master cabang'),
  ('master_bank',              'master_data',     NULL,         ARRAY[]::TEXT[],            ARRAY[]::TEXT[], 'Master bank'),
  ('master_kategori_bantuan',  'master_data',     NULL,         ARRAY[]::TEXT[],            ARRAY[]::TEXT[], 'Master kategori bantuan'),
  ('master_tarif_dana_kematian','master_data',    NULL,         ARRAY[]::TEXT[],            ARRAY[]::TEXT[], 'Master tarif dana kematian'),
  ('master_regional',          'master_data',     NULL,         ARRAY[]::TEXT[],            ARRAY[]::TEXT[], 'Master regional'),
  ('master_witel',             'master_data',     NULL,         ARRAY[]::TEXT[],            ARRAY[]::TEXT[], 'Master witel')
ON CONFLICT (table_name) DO UPDATE
  SET module          = EXCLUDED.module,
      anggota_column  = EXCLUDED.anggota_column,
      mask_columns    = EXCLUDED.mask_columns,
      exclude_columns = EXCLUDED.exclude_columns,
      note            = EXCLUDED.note;

-- =====================================================
-- 4. FUNGSI HELPER: MASKING & TRANSFORMASI NILAI
-- =====================================================

-- Masking nilai sensitif: hanya 4 karakter terakhir + panjang.
-- Contoh: '1234567890123456' -> '****3456 (16)'
CREATE OR REPLACE FUNCTION audit_mask_text(p_value TEXT)
RETURNS TEXT AS $$
BEGIN
  IF p_value IS NULL OR btrim(p_value) = '' THEN
    RETURN p_value;
  END IF;
  IF length(p_value) <= 4 THEN
    RETURN '****';
  END IF;
  RETURN '****' || right(p_value, 4) || ' (' || length(p_value) || ')';
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Salin row (jsonb) dengan: (1) membuang kolom exclude (kredensial dsb.),
-- (2) memasking kolom mask (mis. norek_bank).
CREATE OR REPLACE FUNCTION audit_transform_row(p_row JSONB, p_mask TEXT[], p_exclude TEXT[])
RETURNS JSONB AS $$
DECLARE
  k TEXT;
  v JSONB;
  v_result JSONB := '{}'::JSONB;
BEGIN
  IF p_row IS NULL THEN
    RETURN NULL;
  END IF;

  FOR k, v IN SELECT key, value FROM jsonb_each(p_row) LOOP
    IF p_exclude IS NOT NULL AND k = ANY(p_exclude) THEN
      CONTINUE;
    ELSIF p_mask IS NOT NULL AND k = ANY(p_mask) AND jsonb_typeof(v) = 'string' THEN
      v_result := v_result || jsonb_build_object(k, audit_mask_text(v #>> '{}'));
    ELSE
      v_result := v_result || jsonb_build_object(k, v);
    END IF;
  END LOOP;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Hitung daftar kolom yang nilainya berbeda (diff seluruh kolom, bukan hard-coded).
CREATE OR REPLACE FUNCTION audit_changed_fields(p_old JSONB, p_new JSONB)
RETURNS TEXT[] AS $$
DECLARE
  v_result TEXT[];
BEGIN
  SELECT COALESCE(array_agg(key ORDER BY key), ARRAY[]::TEXT[]) INTO v_result
  FROM (
    SELECT COALESCE(o.key, n.key) AS key
    FROM jsonb_each(COALESCE(p_old, '{}'::JSONB)) o
    FULL JOIN jsonb_each(COALESCE(p_new, '{}'::JSONB)) n ON o.key = n.key
    WHERE o.value IS DISTINCT FROM n.value
  ) diff;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql STABLE;

-- Baca konteks request (header) yang diekspos PostgREST sebagai GUC.
-- Aplikasi mengirim header: x-app-user-id, x-app-user-name, x-app-user-role,
-- x-app-reason, x-app-ip — dibaca oleh lib/supabase-actor.ts.
CREATE OR REPLACE FUNCTION audit_request_context()
RETURNS JSONB AS $$
DECLARE
  v_raw TEXT;
BEGIN
  v_raw := current_setting('request.headers', true);
  IF v_raw IS NULL OR btrim(v_raw) = '' THEN
    RETURN '{}'::JSONB;
  END IF;
  RETURN v_raw::JSONB;
EXCEPTION WHEN others THEN
  RETURN '{}'::JSONB;
END;
$$ LANGUAGE plpgsql STABLE;

-- =====================================================
-- 5. TRIGGER GENERIK audit_log_row()
-- =====================================================
-- Dipasang ke setiap tabel di audit_table_config. Berjalan di transaksi yang
-- sama dengan perubahan data (ACID) sehingga data & audit tidak terpisah.

CREATE OR REPLACE FUNCTION audit_log_row()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cfg      RECORD;
  v_ctx      JSONB;
  v_old      JSONB;
  v_new      JSONB;
  v_changed  TEXT[];
  v_entity   VARCHAR(64);
  v_anggota  UUID;
  v_action   VARCHAR(20);
  v_actor    UUID;
  v_source   VARCHAR(20);
BEGIN
  SELECT * INTO v_cfg
    FROM audit_table_config
   WHERE table_name = TG_TABLE_NAME;

  -- Tabel tidak terdaftar / dinonaktifkan → tidak diaudit.
  IF NOT FOUND OR v_cfg.is_active IS NOT TRUE THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  v_ctx := audit_request_context();

  IF TG_OP = 'INSERT' THEN
    v_old := NULL;
    v_new := audit_transform_row(to_jsonb(NEW), v_cfg.mask_columns, v_cfg.exclude_columns);
    v_action := 'CREATE';
  ELSIF TG_OP = 'UPDATE' THEN
    v_old := audit_transform_row(to_jsonb(OLD), v_cfg.mask_columns, v_cfg.exclude_columns);
    v_new := audit_transform_row(to_jsonb(NEW), v_cfg.mask_columns, v_cfg.exclude_columns);
    v_action := 'UPDATE';
  ELSE
    v_old := audit_transform_row(to_jsonb(OLD), v_cfg.mask_columns, v_cfg.exclude_columns);
    v_new := NULL;
    v_action := 'DELETE';
  END IF;

  v_changed := audit_changed_fields(v_old, v_new);

  -- UPDATE tanpa perubahan berarti → tidak perlu dicatat.
  IF TG_OP = 'UPDATE' AND COALESCE(array_length(v_changed, 1), 0) = 0 THEN
    RETURN NEW;
  END IF;

  v_entity := COALESCE(v_new ->> 'id', v_old ->> 'id');

  -- Soft delete / restore dipetakan ke aksi domain agar mudah dibaca.
  IF TG_OP = 'UPDATE' AND 'deleted_at' = ANY (v_changed) THEN
    IF (v_new ->> 'deleted_at') IS NOT NULL AND (v_old ->> 'deleted_at') IS NULL THEN
      v_action := 'DELETE';
    ELSIF (v_new ->> 'deleted_at') IS NULL AND (v_old ->> 'deleted_at') IS NOT NULL THEN
      v_action := 'RESTORE';
    END IF;
  END IF;

  -- Referensi anggota (untuk penelusuran lintas tabel per anggota).
  v_anggota := NULL;
  IF v_cfg.anggota_column IS NOT NULL THEN
    BEGIN
      v_anggota := COALESCE(
        NULLIF(v_new ->> v_cfg.anggota_column, ''),
        NULLIF(v_old ->> v_cfg.anggota_column, '')
      )::UUID;
    EXCEPTION WHEN others THEN
      v_anggota := NULL;
    END;
  END IF;

  -- Aktor dari header request (session server, bukan request body).
  BEGIN
    v_actor := NULLIF(btrim(COALESCE(v_ctx ->> 'x-app-user-id', '')), '')::UUID;
  EXCEPTION WHEN others THEN
    v_actor := NULL;
  END;

  v_source := CASE WHEN v_actor IS NULL THEN 'system' ELSE 'api' END;

  INSERT INTO audit_log (
    module, table_name, entity_id, anggota_id, action,
    old_values, new_values, changed_fields,
    actor_user_id, actor_name, actor_role_slug, reason,
    source, ip_address
  ) VALUES (
    v_cfg.module, TG_TABLE_NAME, v_entity, v_anggota, v_action,
    v_old, v_new, v_changed,
    v_actor,
    NULLIF(btrim(COALESCE(v_ctx ->> 'x-app-user-name', '')), ''),
    NULLIF(btrim(COALESCE(v_ctx ->> 'x-app-user-role', '')), ''),
    NULLIF(btrim(COALESCE(v_ctx ->> 'x-app-reason', '')), ''),
    v_source,
    NULLIF(btrim(COALESCE(v_ctx ->> 'x-app-ip', '')), '')
  );

  RETURN COALESCE(NEW, OLD);
END;
$$;

COMMENT ON FUNCTION audit_log_row() IS
  'Trigger generik audit trail: mencatat CREATE/UPDATE/DELETE (termasuk soft delete/restore) '
  'ke audit_log dengan old/new values (masked), diff kolom, dan aktor dari header request.';

-- =====================================================
-- 6. PEMASANGAN TRIGGER (attach / detach / attach_all)
-- =====================================================

CREATE OR REPLACE FUNCTION audit_attach(p_table TEXT)
RETURNS void AS $$
BEGIN
  IF to_regclass(format('public.%I', p_table)) IS NULL THEN
    RAISE NOTICE 'audit_attach: tabel % tidak ditemukan — dilewati', p_table;
    RETURN;
  END IF;

  EXECUTE format('DROP TRIGGER IF EXISTS trg_audit_log_ins ON %I', p_table);
  EXECUTE format('DROP TRIGGER IF EXISTS trg_audit_log_upd ON %I', p_table);
  EXECUTE format('DROP TRIGGER IF EXISTS trg_audit_log_del ON %I', p_table);

  EXECUTE format(
    'CREATE TRIGGER trg_audit_log_ins AFTER INSERT ON %I FOR EACH ROW EXECUTE FUNCTION audit_log_row()',
    p_table
  );
  EXECUTE format(
    'CREATE TRIGGER trg_audit_log_upd AFTER UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION audit_log_row()',
    p_table
  );
  EXECUTE format(
    'CREATE TRIGGER trg_audit_log_del AFTER DELETE ON %I FOR EACH ROW EXECUTE FUNCTION audit_log_row()',
    p_table
  );
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION audit_detach(p_table TEXT)
RETURNS void AS $$
BEGIN
  EXECUTE format('DROP TRIGGER IF EXISTS trg_audit_log_ins ON %I', p_table);
  EXECUTE format('DROP TRIGGER IF EXISTS trg_audit_log_upd ON %I', p_table);
  EXECUTE format('DROP TRIGGER IF EXISTS trg_audit_log_del ON %I', p_table);
END;
$$ LANGUAGE plpgsql;

-- Pasang trigger ke SEMUA tabel yang terdaftar & aktif.
CREATE OR REPLACE FUNCTION audit_attach_all()
RETURNS INT AS $$
DECLARE
  v_tbl RECORD;
  v_n   INT := 0;
BEGIN
  FOR v_tbl IN SELECT table_name FROM audit_table_config WHERE is_active IS TRUE LOOP
    PERFORM audit_attach(v_tbl.table_name);
    v_n := v_n + 1;
  END LOOP;
  RETURN v_n;
END;
$$ LANGUAGE plpgsql;

-- Jumlah trigger audit yang terpasang pada sebuah tabel (untuk script verifikasi).
-- Aman untuk tabel yang belum ada (mengembalikan 0).
CREATE OR REPLACE FUNCTION audit_trigger_count(p_table TEXT)
RETURNS INT AS $$
DECLARE
  v_n INT := 0;
  v_rel REGCLASS;
BEGIN
  v_rel := to_regclass(format('public.%I', p_table));
  IF v_rel IS NULL THEN
    RETURN 0; -- tabel tidak ada (migration sumber belum dijalankan)
  END IF;

  SELECT count(*) INTO v_n
    FROM pg_trigger
   WHERE tgname IN ('trg_audit_log_ins', 'trg_audit_log_upd', 'trg_audit_log_del')
     AND tgrelid = v_rel;
  RETURN v_n;
END;
$$ LANGUAGE plpgsql STABLE;

-- Pasang sekarang.
SELECT audit_attach_all();

-- =====================================================
-- 7. PERBAIKAN FK batch_operation_log (GUARDED)
-- =====================================================
-- performed_by menyimpan ID user Prisma ("User".id), BUKAN auth.users.id,
-- sehingga FK ke auth.users membuat INSERT gagal. FK dihapus (additive);
-- nilai disimpan bebas + metadata JSONB tetap menyimpan detail.
-- CATATAN: migration 025 (batch_operation_log) mungkin belum dijalankan —
-- oleh karena itu ALTER dibungkus guard agar migration ini tetap berhasil.
DO $$
BEGIN
  IF to_regclass('public.batch_operation_log') IS NOT NULL THEN
    ALTER TABLE batch_operation_log
      DROP CONSTRAINT IF EXISTS batch_operation_log_performed_by_fkey;
    RAISE NOTICE 'audit: FK batch_operation_log.performed_by dilepas';
  ELSE
    RAISE NOTICE 'audit: tabel batch_operation_log belum ada — perbaikan FK dilewati';
  END IF;
END $$;

-- =====================================================
-- 8. RPC TRANSAKSIONAL: apply_penggantian_rekening
-- =====================================================
-- Membungkus 3 langkah (update anggota, nonaktifkan rekening lama, insert
-- histori) menjadi SATU transaksi atomik — menutup gap "history bisa gagal
-- tanpa rollback data utama" (lib/server/anggota-rekening-service.ts).

CREATE OR REPLACE FUNCTION apply_penggantian_rekening(
  p_anggota_id              UUID,
  p_nama_bank               TEXT,
  p_norek_bank              TEXT,
  p_nama_pemilik_rekening   TEXT,
  p_kode_bank               TEXT,
  p_tanggal_efektif         DATE,
  p_dokumen_pendukung       TEXT,
  p_alasan                  TEXT,
  p_diajukan_oleh           TEXT,
  p_disetujui_oleh          TEXT,
  p_diputuskan_pada         TIMESTAMPTZ
) RETURNS SETOF anggota
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_before RECORD;
  v_now    TIMESTAMPTZ := COALESCE(p_diputuskan_pada, timezone('utc', now()));
BEGIN
  SELECT * INTO v_before
    FROM anggota
   WHERE id = p_anggota_id
     AND deleted_at IS NULL
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Anggota tidak ditemukan atau sudah dihapus';
  END IF;

  -- 1) Rekening baru menjadi aktif.
  UPDATE anggota
     SET nama_bank             = p_nama_bank,
         norek_bank            = p_norek_bank,
         nama_pemilik_rekening = p_nama_pemilik_rekening,
         updated_at            = timezone('utc', now())
   WHERE id = p_anggota_id;

  -- 2) Nonaktifkan rekening aktif lama pada histori.
  UPDATE anggota_rekening
     SET status = 'non_aktif'
   WHERE anggota_id = p_anggota_id
     AND status = 'aktif';

  -- 3) Simpan histori lengkap (lama -> baru), append-only.
  INSERT INTO anggota_rekening (
    anggota_id,
    nama_bank_lama, norek_bank_lama, nama_pemilik_rekening_lama,
    kode_bank, nama_bank, norek_bank, nama_pemilik_rekening, status,
    tanggal_efektif, dokumen_pendukung, alasan,
    diajukan_oleh, disetujui_oleh, diputuskan_pada
  ) VALUES (
    p_anggota_id,
    v_before.nama_bank, v_before.norek_bank, v_before.nama_pemilik_rekening,
    NULLIF(btrim(COALESCE(p_kode_bank, '')), ''), p_nama_bank, p_norek_bank, p_nama_pemilik_rekening, 'aktif',
    p_tanggal_efektif, p_dokumen_pendukung, p_alasan,
    p_diajukan_oleh, p_disetujui_oleh, v_now
  );

  RETURN QUERY SELECT * FROM anggota WHERE id = p_anggota_id;
END;
$$;

COMMENT ON FUNCTION apply_penggantian_rekening(UUID, TEXT, TEXT, TEXT, TEXT, DATE, TEXT, TEXT, TEXT, TEXT, TIMESTAMPTZ) IS
  'Terapkan penggantian rekening anggota secara atomik (rekening aktif + histori append-only dalam satu transaksi).';

-- =====================================================
-- END OF MIGRATION 036
-- =====================================================






-- =====================================================
-- FILE: 037_audit_extras.sql
-- =====================================================

-- =====================================================
-- MIGRATION 037: AUDIT EXTRA — notification_routing
-- =====================================================
-- Melengkapi coverage audit trail (migration 036) untuk tabel konfigurasi
-- routing notifikasi yang dikelola admin. Additive & idempotent.
--
-- Catatan: tabel notifications & chat_messages TIDAK didaftarkan karena
-- volume tinggi (insert otomatis) — dipertimbangkan kebisingan, bukan data
-- yang perlu ditelusuri per perubahan.
-- =====================================================

INSERT INTO audit_table_config (table_name, module, anggota_column, mask_columns, exclude_columns, note)
VALUES
  ('notification_routing', 'sistem', NULL, ARRAY[]::TEXT[], ARRAY[]::TEXT[], 'Konfigurasi routing notifikasi')
ON CONFLICT (table_name) DO UPDATE
  SET module          = EXCLUDED.module,
      anggota_column  = EXCLUDED.anggota_column,
      mask_columns    = EXCLUDED.mask_columns,
      exclude_columns = EXCLUDED.exclude_columns,
      note            = EXCLUDED.note;

-- Pasang trigger ke tabel yang baru didaftarkan.
SELECT audit_attach_all();

-- =====================================================
-- END OF MIGRATION 037
-- =====================================================


-- =====================================================
-- FILE: 038_deprecate_anggota_history_trigger.sql
-- =====================================================

-- =====================================================
-- MIGRATION 038: DEPRECATE TRIGGER AUDIT LAMA (anggota_history)
-- =====================================================
-- Sejak migration 036, seluruh perubahan `anggota` dicatat ke `audit_log`
-- (aktor + role + diff semua kolom, transaksional). Trigger lama
-- `track_anggota_changes` (migration 003) menulis DUPLIKAT ke
-- `anggota_history` dengan `changed_by` yang selalu NULL (auth.uid() tidak
-- dipakai aplikasi).
--
-- Migration ini MENGHENTIKAN trigger lama — TIDAK menghapus data historis.
-- Tabel `anggota_history` dipertahankan sebagai arsip; API riwayat anggota
-- (`GET /api/anggota/[id]/history`) kini membaca `audit_log`.
--
-- Idempotent & additive.
-- =====================================================

DROP TRIGGER IF EXISTS track_anggota_insert ON anggota;
DROP TRIGGER IF EXISTS track_anggota_update ON anggota;
DROP TRIGGER IF EXISTS track_anggota_delete ON anggota;

COMMENT ON TABLE anggota_history IS
  'ARSIP: audit trail lama anggota (migration 003). Trigger dihentikan oleh migration 038; '
  'sumber riwayat aktif = audit_log (migration 036).';

-- Pastikan trigger audit terpusat tetap terpasang di semua tabel terdaftar.
SELECT audit_attach_all();

-- =====================================================
-- END OF MIGRATION 038
-- =====================================================
