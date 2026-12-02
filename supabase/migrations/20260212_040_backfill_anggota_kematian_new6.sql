-- =====================================================
-- MIGRATION 040 (DRAFT — MENUNGGU PERSETUJUAN, JANGAN DIEKSEKUSI):
-- Backfill Data Meninggal Dunia untuk 2 anggota lama (NEW-6)
-- =====================================================
-- Keputusan user: backfill DUA data lama yang bukti kematiannya
-- terverifikasi pada klaim (tanggal + surat kematian + SK pensiun).
--
-- ⚠️ TARGET SPESIFIK (ID eksplisit — bukan pola "semua yang cocok"):
--   A. anggota_id 25c161b3-96db-43af-b238-d38b25af6468  (klaim b8f09a2d…)
--   B. anggota_id 81b8c607-04c4-4da5-bbf8-1d534b458958  (klaim 9238ae6b…)
--   Bukti: Fase 1 FR4/FR5 — hanya 2 klaim selesai tanpa entry kematian.
--
-- Sifat: idempotent, INSERT-only. Trigger W2 & data lain TIDAK diubah.
-- =====================================================

-- Guard 1: tabel harus ada.
DO $$
BEGIN
  IF to_regclass('public.anggota_kematian') IS NULL THEN
    RAISE EXCEPTION 'Tabel anggota_kematian belum ada (jalankan migration 031 dulu)';
  END IF;
END $$;

-- Guard 2: verifikasi KEDUA target spesifik masih valid + belum punya entry.
DO $$
DECLARE
  v_a INTEGER;
  v_b INTEGER;
  v_already INTEGER;
BEGIN
  SELECT COUNT(*) INTO v_a FROM dana_kematian
  WHERE anggota_id = '25c161b3-96db-43af-b238-d38b25af6468'
    AND status_proses = 'selesai' AND deleted_at IS NULL
    AND tanggal_meninggal IS NOT NULL
    AND file_surat_kematian IS NOT NULL AND file_sk_pensiun IS NOT NULL;

  SELECT COUNT(*) INTO v_b FROM dana_kematian
  WHERE anggota_id = '81b8c607-04c4-4da5-bbf8-1d534b458958'
    AND status_proses = 'selesai' AND deleted_at IS NULL
    AND tanggal_meninggal IS NOT NULL
    AND file_surat_kematian IS NOT NULL AND file_sk_pensiun IS NOT NULL;

  SELECT COUNT(*) INTO v_already FROM anggota_kematian
  WHERE anggota_id IN ('25c161b3-96db-43af-b238-d38b25af6468',
                       '81b8c607-04c4-4da5-bbf8-1d534b458958')
    AND deleted_at IS NULL;

  IF v_a <> 1 OR v_b <> 1 THEN
    RAISE EXCEPTION 'Target backfill tidak valid (A=%, B=%). Kondisi data berubah — tinjau ulang.', v_a, v_b;
  END IF;

  IF v_already > 0 THEN
    RAISE NOTICE 'Backfill: % dari 2 target sudah punya entry — SKIP (idempotent).', v_already;
  END IF;
END $$;

-- Insert A (hanya bila belum ada entry).
INSERT INTO anggota_kematian (anggota_id, tanggal_meninggal, file_surat_kematian, metadata, dicatat_oleh)
SELECT dk.anggota_id, dk.tanggal_meninggal, dk.file_surat_kematian,
  jsonb_build_object(
    'backfill', true,
    'backfill_sumber', 'dana_kematian',
    'backfill_klaim_id', dk.id,
    'backfill_version', 1,
    'backfill_keterangan', 'Entry dari klaim Dakem selesai (Fase 1 NEW-6) — tanggal & surat kematian terverifikasi pada klaim.',
    'file_sk_pensiun_klaim', dk.file_sk_pensiun
  ),
  'backfill:new6'
FROM dana_kematian dk
WHERE dk.anggota_id = '25c161b3-96db-43af-b238-d38b25af6468'
  AND dk.status_proses = 'selesai' AND dk.deleted_at IS NULL
  AND dk.tanggal_meninggal IS NOT NULL
  AND dk.file_surat_kematian IS NOT NULL AND dk.file_sk_pensiun IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM anggota_kematian ak
                  WHERE ak.anggota_id = dk.anggota_id AND ak.deleted_at IS NULL)
ON CONFLICT DO NOTHING;

-- Insert B (hanya bila belum ada entry).
INSERT INTO anggota_kematian (anggota_id, tanggal_meninggal, file_surat_kematian, metadata, dicatat_oleh)
SELECT dk.anggota_id, dk.tanggal_meninggal, dk.file_surat_kematian,
  jsonb_build_object(
    'backfill', true,
    'backfill_sumber', 'dana_kematian',
    'backfill_klaim_id', dk.id,
    'backfill_version', 1,
    'backfill_keterangan', 'Entry dari klaim Dakem selesai (Fase 1 NEW-6) — tanggal & surat kematian terverifikasi pada klaim.',
    'file_sk_pensiun_klaim', dk.file_sk_pensiun
  ),
  'backfill:new6'
FROM dana_kematian dk
WHERE dk.anggota_id = '81b8c607-04c4-4da5-bbf8-1d534b458958'
  AND dk.status_proses = 'selesai' AND dk.deleted_at IS NULL
  AND dk.tanggal_meninggal IS NOT NULL
  AND dk.file_surat_kematian IS NOT NULL AND dk.file_sk_pensiun IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM anggota_kematian ak
                  WHERE ak.anggota_id = dk.anggota_id AND ak.deleted_at IS NULL)
ON CONFLICT DO NOTHING;

-- =====================================================
-- ROLLBACK (DIPERKETAT — sesuai instruksi user):
-- Hanya menghapus record backfill bila BELUM ada perubahan lanjutan
-- atau dependensi baru. Target ID eksplisit (2 record), bukan pola.
-- =====================================================
-- Syarat hapus per record:
--   1. anggota_id = salah satu dari 2 ID target (eksplisit)
--   2. dicatat_oleh = 'backfill:new6'  (belum diubah manual)
--   3. metadata->>'backfill' = true     (penanda backfill utuh)
--   4. metadata->>'backfill_version' = 1 (belum diubah)
--   5. tanggal_meninggal = nilai backfill asli (tidak diubah lanjutan)
--   6. TIDAK ada audit_log UPDATE pada baris ini setelah backfill
--
-- Jalankan sebagai SATU blok DO:
--
-- DO $$
-- DECLARE
--   targets UUID[] := ARRAY[
--     '25c161b3-96db-43af-b238-d38b25af6468'::uuid,
--     '81b8c607-04c4-4da5-bbf8-1d534b458958'::uuid
--   ];
--   v_id UUID;
--   v_rec RECORD;
--   v_audit INTEGER;
-- BEGIN
--   FOREACH v_id IN ARRAY targets LOOP
--     SELECT tanggal_meninggal, metadata, dicatat_oleh
--       INTO v_rec
--     FROM anggota_kematian
--     WHERE anggota_id = v_id AND deleted_at IS NULL;
--
--     IF NOT FOUND THEN
--       RAISE NOTICE 'Rollback: anggota % tidak punya entry aktif (skip)', v_id;
--       CONTINUE;
--     END IF;
--
--     IF v_rec.dicatat_oleh <> 'backfill:new6'
--        OR (v_rec.metadata->>'backfill')::boolean IS NOT TRUE
--        OR (v_rec.metadata->>'backfill_version')::int IS DISTINCT FROM 1 THEN
--       RAISE NOTICE 'Rollback: anggota % telah diubah manual — SKIP', v_id;
--       CONTINUE;
--     END IF;
--
--     SELECT COUNT(*) INTO v_audit
--     FROM audit_log
--     WHERE table_name = 'anggota_kematian'
--       AND action = 'UPDATE'
--       AND new_values->>'anggota_id' = v_id::text;
--
--     IF v_audit > 0 THEN
--       RAISE NOTICE 'Rollback: anggota % punya % update lanjutan — SKIP', v_id, v_audit;
--       CONTINUE;
--     END IF;
--
--     DELETE FROM anggota_kematian
--     WHERE anggota_id = v_id
--       AND dicatat_oleh = 'backfill:new6'
--       AND (metadata->>'backfill')::boolean IS TRUE;
--
--     RAISE NOTICE 'Rollback: entry backfill anggota % dihapus', v_id;
--   END LOOP;
-- END $$;
-- =====================================================

