/**
 * STAGING — Build bundle SQL bootstrap baseline (mirror production).
 * Menggabungkan migration yang TERAPKAN di production (Fase 0) sesuai urutan.
 * TIDAK mengeksekusi apa pun — hanya menulis file gabungan untuk direview.
 *
 * Usage: node scripts/staging/build-bootstrap-bundle.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const DIR = path.join(process.cwd(), 'supabase/migrations');
const OUT = path.join(process.cwd(), 'supabase/staging-bootstrap-baseline.sql');

/** Urutan persis seperti yang TERAPKAN di production (Fase 0). */
const ORDER = [
  '001_create_anggota_table.sql',
  '002_create_dana_kematian_table.sql',
  '003_create_anggota_history_table.sql',
  '003_create_dana_sosial_table.sql',
  '003_create_pembayaran_sumbangan_table.sql',
  '004_add_kode_cabang_field.sql',
  '004_create_arus_kas_table.sql',
  '005_create_laporan_periode_table.sql',
  '006_enhance_dana_kematian_workflow.sql',
  '007_create_wilayah_tables.sql',
  '008_create_nik_inheritance_tables.sql',
  '009_fix_dana_kematian_data_perubahan.sql',
  '010_fix_audit_dana_kematian_actor_id.sql',
  '011_enhance_dana_kematian_complete_workflow.sql',
  '011_fix_audit_trigger_typo.sql',
  '012_fix_log_trigger_nullable.sql',
  '013_create_dana_kematian_roles_permissions.sql',
  '014_add_anggota_enhancements.sql',
  '015_fix_dana_kematian_enum_drift.sql',
  '016_standardize_role_slugs.sql',
  '017_add_kode_cabang_fk.sql',
  '018_create_master_bank.sql',
  '020_create_master_tarif_dana_kematian.sql',
  '021_add_audit_trail_to_master_tables.sql',
  '022_create_master_kategori_bantuan.sql',
  // Tabel notifikasi harus ada SEBELUM 023 (023 menyisipkan routing event baru).
  '20260513_create_chat_messages.sql',
  '20260513_create_notifications.sql',
  '20260520_notification_routing.sql',
  '023_add_dakem_workflow_statuses.sql',
  '024_create_regional_witel_hierarchy.sql',
  '026_formalize_dakem_document_columns.sql',
  '027_dakem_claim_config_anggota_approval.sql',
  '028_anggota_create_approval.sql',
  '029_create_pengajuan_mutasi_cabang.sql',
  '030_add_cabang_tujuan_pengajuan_mutasi.sql',
  '031_create_anggota_kematian.sql',
  '032_create_pengakhiran_keanggotaan.sql',
  '033_create_anggota_kepengurusan.sql',
  '034_add_alasan_pemberhentian.sql',
  '035_create_penggantian_rekening.sql',
  '036_create_audit_trail.sql',
  '037_audit_extras.sql',
  '038_deprecate_anggota_history_trigger.sql',
];

const header = `-- =====================================================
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
-- ISI: ${ORDER.length} file migration yang TERAPKAN di production (Fase 0).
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

`;

const parts = [header];
for (const file of ORDER) {
  const full = path.join(DIR, file);
  const sql = readFileSync(full, 'utf8');
  parts.push(`\n\n-- =====================================================\n-- FILE: ${file}\n-- =====================================================\n\n`);
  parts.push(sql.endsWith('\n') ? sql : sql + '\n');
}

writeFileSync(OUT, parts.join(''), 'utf8');
const lines = parts.join('').split('\n').length;
console.log(`✅ Bundle dibuat: supabase/staging-bootstrap-baseline.sql (${ORDER.length} file, ±${lines} baris)`);
