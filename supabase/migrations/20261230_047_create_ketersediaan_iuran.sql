-- Migration 047: Tabel ketersediaan_iuran untuk penyimpanan dokumen scan iuran anggota
CREATE TABLE IF NOT EXISTS public.ketersediaan_iuran (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  anggota_id uuid NOT NULL REFERENCES public.anggota(id) ON DELETE CASCADE,
  nik text NOT NULL,
  nama_anggota text NOT NULL,
  kode_cabang text,
  nama_cabang text,
  nomor_scan_iuran text NOT NULL,
  file_scan_iuran text NOT NULL,
  catatan text,
  created_by text,
  created_by_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_ketersediaan_iuran_anggota_id
  ON public.ketersediaan_iuran (anggota_id);
CREATE INDEX IF NOT EXISTS idx_ketersediaan_iuran_nik
  ON public.ketersediaan_iuran (nik);
CREATE INDEX IF NOT EXISTS idx_ketersediaan_iuran_created_at
  ON public.ketersediaan_iuran (created_at DESC);
