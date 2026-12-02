/**
 * FASE 0 — Agregat data quality (READ-ONLY, hanya COUNT/GROUP BY — tanpa PII).
 * Usage: npx tsx scripts/verify-phase0-data-quality.ts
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
  await q('DQ1 STATUS_ANGGOTA_DIST', `
    SELECT status_anggota::text AS status, COUNT(*) AS jumlah
    FROM anggota WHERE deleted_at IS NULL GROUP BY 1 ORDER BY 2 DESC
  `);
  await q('DQ2 SK_PENSIUN_DIST', `
    SELECT sk_pensiun::text AS nilai, COUNT(*) AS jumlah
    FROM anggota WHERE deleted_at IS NULL GROUP BY 1 ORDER BY 2 DESC
  `);
  await q('DQ3 STATUS_IURAN_DIST', `
    SELECT status_iuran::text AS nilai, COUNT(*) AS jumlah
    FROM anggota WHERE deleted_at IS NULL GROUP BY 1 ORDER BY 2 DESC
  `);
  await q('DQ4 KODE_CABANG_FILL', `
    SELECT
      COUNT(*) AS total,
      COUNT(kode_cabang) AS dengan_kode,
      COUNT(*) - COUNT(kode_cabang) AS tanpa_kode
    FROM anggota WHERE deleted_at IS NULL
  `);
  await q('DQ5 DAKEM_KODE_CABANG_WUJUD_DI_DATA', `
    SELECT COUNT(*) AS rows FROM dana_kematian
  `);
  await prisma.$disconnect();
  console.log('\n✅ Agregat data quality READ-ONLY selesai.');
}

main().catch((e) => {
  console.error('FATAL:', e);
  process.exit(1);
});
