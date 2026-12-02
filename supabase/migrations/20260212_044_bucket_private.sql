-- =====================================================
-- MIGRATION 044: Set storage buckets to PRIVATE (S5)
-- =====================================================
-- Semua komponen frontend sudah bermigrasi ke signed URL
-- via /api/files (session + permission + path validation).
-- Bucket private = URL publik tidak lagi dapat diakses
-- tanpa signed URL yang berumur 300 detik.
-- =====================================================

UPDATE storage.buckets SET public = false WHERE id IN ('anggota', 'dana-kematian');

-- =====================================================
-- ROLLBACK:
-- UPDATE storage.buckets SET public = true WHERE id IN ('anggota', 'dana-kematian');
-- =====================================================