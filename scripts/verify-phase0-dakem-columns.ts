/**
 * FASE 0 — Daftar kolom dana_kematian (drift analysis). READ-ONLY.
 * Usage: npx tsx scripts/verify-phase0-dakem-columns.ts
 */
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const directUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
const prisma = new PrismaClient(
  directUrl ? { datasources: { db: { url: directUrl } } } : undefined,
);

async function main() {
  const rows = await prisma.$queryRawUnsafe<Array<{ column_name: string }>>(
    `SELECT column_name FROM information_schema.columns
     WHERE table_schema='public' AND table_name='dana_kematian'
     ORDER BY ordinal_position`,
  );
  console.log(rows.map((r) => r.column_name).join('\n'));
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error('FATAL:', e);
  process.exit(1);
});
