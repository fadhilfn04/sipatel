-- Rollback Migration 046: Hapus relasi FK tambahan pada nik_kepemilikan

DROP INDEX IF EXISTS public.idx_nik_kepemilikan_ahli_waris_anggota_id;
DROP INDEX IF EXISTS public.idx_nik_kepemilikan_pewaris_anggota_id;

ALTER TABLE public.nik_kepemilikan
  DROP COLUMN IF EXISTS ahli_waris_anggota_id,
  DROP COLUMN IF EXISTS pewaris_anggota_id;
