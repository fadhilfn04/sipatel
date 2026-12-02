/**
 * FASE 0 — Investigasi lanjutan object DB yang tidak ada di file migration.
 * READ-ONLY: hanya pg_get_functiondef / pg_get_triggerdef / SELECT struktur.
 *
 * Usage: npx tsx scripts/verify-phase0-db-extra.ts
 */
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const directUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
const prisma = new PrismaClient(
  directUrl ? { datasources: { db: { url: directUrl } } } : undefined,
);

const rep = (_k: string, v: unknown) => (typeof v === 'bigint' ? Number(v) : v);

async function q(name: string, sql: string) {
  try {
    const rows = await prisma.$queryRawUnsafe(sql);
    console.log(`\n===== ${name} =====`);
    console.log(JSON.stringify(rows, rep, 2));
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    console.log(`\n===== ${name} =====\nERROR: ${msg}`);
  }
}

async function main() {
  // Struktur tabel yang tidak dikenal
  await q('X1 DANA_KEMATIAN_STATUS_LOG_COLUMNS', `
    SELECT column_name, data_type, is_nullable
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'dana_kematian_status_log'
    ORDER BY ordinal_position
  `);
  await q('X2 DANA_KEMATIAN_STATUS_LOG_COUNT', `
    SELECT COUNT(*) AS rows FROM public.dana_kematian_status_log
  `);

  // Definisi trigger yang tidak ada di migration files
  await q('X3 TRIGGER_DEFS_UNTRACKED', `
    SELECT t.tgname AS trigger_name, c.relname AS table_name,
           pg_get_triggerdef(t.oid) AS definition
    FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND NOT t.tgisinternal
      AND t.tgname IN ('trg_auto_update_member_status',
                       'trg_log_dana_kematian_status_change')
    ORDER BY t.tgname
  `);

  // Definisi fungsi yang tidak ada di migration files
  await q('X4 FUNCTION_DEFS_UNTRACKED', `
    SELECT p.proname AS function_name,
           pg_get_functiondef(p.oid) AS definition
    FROM pg_proc p
    WHERE p.pronamespace = 'public'::regnamespace
      AND p.proname IN ('auto_update_member_status_on_claim_complete',
                        'log_dana_kematian_status_change',
                        'transfer_nik',
                        'calculate_duration_days',
                        'get_claim_start_date',
                        'get_dana_kematian_duration',
                        'get_dana_kematian_sla_status',
                        'update_dana_kematian_updated_at',
                        'track_anggota_changes')
    ORDER BY p.proname
  `);

  await prisma.$disconnect();
  console.log('\n✅ Investigasi lanjutan READ-ONLY selesai.');
}

main().catch((e) => {
  console.error('FATAL:', e);
  process.exit(1);
});
