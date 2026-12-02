/**
 * FASE 1 — Investigasi NEW-6 (lanjutan, READ-ONLY):
 * dua anggota berstatus 'meninggal' TANPA entry anggota_kematian.
 * Mengambil data klaim dakem terkait + riwayat transisi (tanpa PII nama/NIK).
 * Usage: npx tsx scripts/verify-phase1-news6-deep.ts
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
  // Q1: klaim dakem milik anggota meninggal-tanpa-entry (fakta klaim, tanpa PII)
  await q('Q1 KLAIM_2_ANGGOTA_TANPA_ENTRY', `
    SELECT dk.id, dk.status_proses::text AS status, dk.tanggal_meninggal,
           (dk.file_surat_kematian IS NOT NULL) AS ada_surat_kematian,
           (dk.file_sk_pensiun IS NOT NULL) AS ada_sk_pensiun,
           dk.besaran_dana_kematian, dk.created_at, dk.updated_at,
           dk.cabang_asal_melapor
    FROM dana_kematian dk
    WHERE dk.anggota_id IN (
      SELECT a.id FROM anggota a
      WHERE a.status_anggota = 'meninggal' AND a.deleted_at IS NULL
        AND NOT EXISTS (SELECT 1 FROM anggota_kematian ak
                        WHERE ak.anggota_id = a.id AND ak.deleted_at IS NULL)
    ) AND dk.deleted_at IS NULL
    ORDER BY dk.created_at
  `);

  // Q2: riwayat transisi status klaim tersebut (bukti jalur menuju selesai)
  await q('Q2 RIWAYAT_TRANSISI_KLAIM', `
    SELECT r.dana_kematian_id, r.status_dari, r.status_ke, r.actor_role, r.catatan,
           r.timestamp
    FROM riwayat_proses_dakem r
    WHERE r.dana_kematian_id IN (
      SELECT dk.id FROM dana_kematian dk
      WHERE dk.anggota_id IN (
        SELECT a.id FROM anggota a
        WHERE a.status_anggota = 'meninggal' AND a.deleted_at IS NULL
          AND NOT EXISTS (SELECT 1 FROM anggota_kematian ak
                          WHERE ak.anggota_id = a.id AND ak.deleted_at IS NULL)
      ) AND dk.deleted_at IS NULL
    )
    ORDER BY r.dana_kematian_id, r.timestamp
  `);

  // Q3: klaim selesai via status_log untracked (jejak kadaluarsa jalur manual)
  await q('Q3 STATUS_LOG_UNTRACKED_KLAIM', `
    SELECT s.dana_kematian_id, s.status_from, s.status_to, s.actor_role,
           s.tanggal_lapor, s.durasi_total_hari, s.created_at
    FROM dana_kematian_status_log s
    WHERE s.dana_kematian_id IN (
      SELECT dk.id FROM dana_kematian dk
      WHERE dk.anggota_id IN (
        SELECT a.id FROM anggota a
        WHERE a.status_anggota = 'meninggal' AND a.deleted_at IS NULL
          AND NOT EXISTS (SELECT 1 FROM anggota_kematian ak
                          WHERE ak.anggota_id = a.id AND ak.deleted_at IS NULL)
      ) AND dk.deleted_at IS NULL
    )
    ORDER BY s.dana_kematian_id, s.created_at
  `);

  // Q4: timestamp perubahan status anggota vs timestamp selesai klaim
  await q('Q4 WAKTU_STATUS_ANGGOTA_VS_KLAIM', `
    SELECT a.id AS anggota_id, a.updated_at AS anggota_status_diubah_pada,
           (SELECT MAX(dk.updated_at) FROM dana_kematian dk
             WHERE dk.anggota_id = a.id AND dk.status_proses = 'selesai'
               AND dk.deleted_at IS NULL) AS klaim_selesai_pada
    FROM anggota a
    WHERE a.status_anggota = 'meninggal' AND a.deleted_at IS NULL
      AND NOT EXISTS (SELECT 1 FROM anggota_kematian ak
                      WHERE ak.anggota_id = a.id AND ak.deleted_at IS NULL)
  `);

  await prisma.$disconnect();
  console.log('\n✅ Investigasi NEW-6 lanjutan (READ-ONLY) selesai.');
}

main().catch((e) => {
  console.error('FATAL:', e);
  process.exit(1);
});
