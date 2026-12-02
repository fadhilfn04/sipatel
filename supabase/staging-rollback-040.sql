-- =====================================================
-- STAGING — Uji rollback migration 040 (blok guard resmi).
-- Hanya untuk STAGING (dijalankan via npm run staging:sql).
-- =====================================================
DO $$
DECLARE
  targets UUID[] := ARRAY[
    '25c161b3-96db-43af-b238-d38b25af6468'::uuid,
    '81b8c607-04c4-4da5-bbf8-1d534b458958'::uuid
  ];
  v_id UUID;
  v_rec RECORD;
  v_audit INTEGER;
BEGIN
  FOREACH v_id IN ARRAY targets LOOP
    SELECT tanggal_meninggal, metadata, dicatat_oleh INTO v_rec
    FROM anggota_kematian WHERE anggota_id = v_id AND deleted_at IS NULL;

    IF NOT FOUND THEN
      RAISE NOTICE 'Rollback: anggota % tidak punya entry aktif (skip)', v_id;
      CONTINUE;
    END IF;

    IF v_rec.dicatat_oleh <> 'backfill:new6'
       OR (v_rec.metadata->>'backfill')::boolean IS NOT TRUE
       OR (v_rec.metadata->>'backfill_version')::int IS DISTINCT FROM 1 THEN
      RAISE NOTICE 'Rollback: anggota % telah diubah manual - SKIP', v_id;
      CONTINUE;
    END IF;

    SELECT COUNT(*) INTO v_audit
    FROM audit_log
    WHERE table_name = 'anggota_kematian' AND action = 'UPDATE'
      AND new_values->>'anggota_id' = v_id::text;

    IF v_audit > 0 THEN
      RAISE NOTICE 'Rollback: anggota % punya % update lanjutan - SKIP', v_id, v_audit;
      CONTINUE;
    END IF;

    DELETE FROM anggota_kematian
    WHERE anggota_id = v_id
      AND dicatat_oleh = 'backfill:new6'
      AND (metadata->>'backfill')::boolean IS TRUE;

    RAISE NOTICE 'Rollback: entry backfill anggota % dihapus', v_id;
  END LOOP;
END $$;
