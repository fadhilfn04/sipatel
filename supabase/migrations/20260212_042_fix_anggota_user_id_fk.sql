-- =====================================================
-- MIGRATION 042: Fix anggota.user_id FK (F-STG-1)
-- =====================================================
-- MASALAH: FK `anggota_user_id_fkey` menunjuk ke auth.users(id)
-- (Supabase Auth), tetapi aplikasi memakai Prisma "User" untuk
-- authentication. Akibatnya anggota.user_id TIDAK PERNAH terisi
-- (FK menolak ID Prisma) → scoping cabang non-admin tidak berfungsi.
--
-- FIX: Drop FK lama (→ auth.users). TIDAK menambah FK baru karena
-- type mismatch (user_id UUID vs "User".id TEXT) — validasi
-- dilakukan di level API (user_id di-resolve server-side dari
-- session, bukan input user → tidak ada risiko injection).
--
-- Semua nilai user_id saat ini = NULL (FK lama memblokir) → aman.
-- =====================================================

-- Drop FK lama (→ auth.users)
ALTER TABLE anggota DROP CONSTRAINT IF EXISTS anggota_user_id_fkey;

-- Index untuk performa query scoping (user_id)
CREATE INDEX IF NOT EXISTS idx_anggota_user_id ON anggota(user_id);

COMMENT ON COLUMN anggota.user_id IS
  'ID user Prisma (di-resolve server-side dari session NextAuth). '
  'Digunakan untuk scoping cabang non-admin. Tidak ada FK database — '
  'validasi relasi dilakukan di API layer.';

-- =====================================================
-- ROLLBACK:
-- ALTER TABLE anggota ADD CONSTRAINT anggota_user_id_fkey
--   FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
-- DROP INDEX IF EXISTS idx_anggota_user_id;
-- =====================================================
