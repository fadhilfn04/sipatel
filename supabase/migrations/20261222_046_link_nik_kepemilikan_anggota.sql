-- Migration 046: Tautkan riwayat pewarisan NIK ke tabel anggota (FK nullable)
--
-- Tujuan:
--   1. `pewaris_anggota_id` mencatat anggota asli (almarhum) yang mewariskan NIK.
--   2. `ahli_waris_anggota_id` mencatat record anggota ahli waris bila sudah
--      terdaftar di tabel `anggota`.
--   3. Kolom `anggota_id` (VARCHAR(255)) dipertahankan sebagai snapshot nama
--      ahli waris agar riwayat lama & ahli waris yang belum terdaftar tetap aman.

ALTER TABLE public.nik_kepemilikan
  ADD COLUMN IF NOT EXISTS pewaris_anggota_id UUID REFERENCES public.anggota(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS ahli_waris_anggota_id UUID REFERENCES public.anggota(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_nik_kepemilikan_pewaris_anggota_id
  ON public.nik_kepemilikan(pewaris_anggota_id);

CREATE INDEX IF NOT EXISTS idx_nik_kepemilikan_ahli_waris_anggota_id
  ON public.nik_kepemilikan(ahli_waris_anggota_id);

COMMENT ON COLUMN public.nik_kepemilikan.pewaris_anggota_id IS
  'Referensi anggota asli (meninggal) pemilik NIK yang diwariskan';
COMMENT ON COLUMN public.nik_kepemilikan.ahli_waris_anggota_id IS
  'Referensi anggota ahli waris bila sudah terdaftar pada tabel anggota (nullable)';
