/**
 * FASE 1 — Investigasi NEW-6: bukti konsistensi status 'meninggal' (READ-ONLY).
 * Hanya agregat COUNT — tidak menampilkan data anggota.
 * Usage: npx tsx scripts/verify-phase1-news6-consistency.ts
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
  // N1: anggota 'meninggal' yang TIDAK punya entry anggota_kematian (inkonsistensi skenario B)
  await q('N1 MENINGGAL_TANPA_ENTRY_KEMATIAN', `
    SELECT COUNT(*) AS jumlah
    FROM anggota a
    WHERE a.status_anggota = 'meninggal' AND a.deleted_at IS NULL
      AND NOT EXISTS (
        SELECT 1 FROM anggota_kematian ak
        WHERE ak.anggota_id = a.id AND ak.deleted_at IS NULL
      )
  `);

  // N2: anggota 'meninggal' vs punya klaim dakem selesai
  await q('N2 MENINGGAL_VS_KLAIM_SELESAI', `
    SELECT
      COUNT(*) FILTER (WHERE ada_kematian) AS dengan_entry_kematian,
      COUNT(*) FILTER (WHERE NOT ada_kematian) AS tanpa_entry_kematian,
      COUNT(*) FILTER (WHERE ada_klaim_selesai) AS dengan_klaim_selesai,
      COUNT(*) FILTER (WHERE ada_klaim_selesai AND NOT ada_kematian) AS selesai_tanpa_entry
    FROM (
      SELECT a.id,
        EXISTS (SELECT 1 FROM anggota_kematian ak WHERE ak.anggota_id = a.id AND ak.deleted_at IS NULL) AS ada_kematian,
        EXISTS (SELECT 1 FROM dana_kematian dk WHERE dk.anggota_id = a.id AND dk.status_proses = 'selesai' AND dk.deleted_at IS NULL) AS ada_klaim_selesai
      FROM anggota a
      WHERE a.status_anggota = 'meninggal' AND a.deleted_at IS NULL
    ) x
  `);

  // N3: jejak audit perubahan status_anggota anggota (aktor & waktu — tanpa nilai data)
  await q('N3 AUDIT_STATUS_ANGGOTA_CHANGES', `
    SELECT occurred_at, action, actor_name, actor_role_slug,
           changed_fields
    FROM audit_log
    WHERE table_name = 'anggota'
      AND changed_fields @> ARRAY['status_anggota']
    ORDER BY occurred_at DESC
    LIMIT 10
  `);

  // N4: klaim selesai yang TIDAK memiliki entry kematian (sumber trigger)
  await q('N4 KLAIM_SELESAI_TANPA_ENTRY', `
    SELECT COUNT(*) AS jumlah
    FROM dana_kematian dk
    WHERE dk.status_proses = 'selesai' AND dk.deleted_at IS NULL
      AND dk.anggota_id IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM anggota_kematian ak
        WHERE ak.anggota_id = dk.anggota_id AND ak.deleted_at IS NULL
      )
  `);

  await prisma.$disconnect();
  console.log('\n✅ Investigasi konsistensi NEW-6 (READ-ONLY) selesai.');
}

main().catch((e) => {
  console.error('FATAL:', e);
  process.exit(1);
});
