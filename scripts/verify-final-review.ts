/**
 * FINAL PRE-PRODUCTION REVIEW — Verifikasi komprehensif migration 039/039b/040/041.
 * READ-ONLY: hanya SELECT katalog + COUNT + permission check.
 * Usage: npx tsx scripts/verify-final-review.ts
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
    return rows;
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    console.log(`\n===== ${name} =====\nERROR: ${msg}`);
    return [];
  }
}

async function main() {
  // FR1: Full inventory 48 tabel — RLS, policy, privilege
  await q('FR1 FULL_TABLE_INVENTORY', `
    SELECT
      c.relname AS table_name,
      c.relrowsecurity AS rls_enabled,
      (SELECT COUNT(*) FROM pg_policies p
        WHERE p.schemaname = 'public' AND p.tablename = c.relname) AS policy_count,
      has_table_privilege('anon', format('public.%I', c.relname), 'SELECT') AS anon_sel,
      has_table_privilege('anon', format('public.%I', c.relname), 'INSERT') AS anon_ins,
      has_table_privilege('anon', format('public.%I', c.relname), 'DELETE') AS anon_del,
      has_table_privilege('service_role', format('public.%I', c.relname), 'SELECT') AS svc_sel
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
    ORDER BY c.relname
  `);

  // FR2: Verifikasi business_rule_documentation ADA atau TIDAK
  await q('FR2 BUSINESS_RULE_DOC_EXISTS', `
    SELECT to_regclass('public.business_rule_documentation') IS NOT NULL AS exists
  `);

  // FR3: Detail policy yang ada (untuk verifikasi dampak DROP)
  await q('FR3 POLICY_DETAIL', `
    SELECT schemaname, tablename, policyname, cmd, roles,
           pg_get_expr(qual, 0) AS using_expr
    FROM pg_policies
    WHERE schemaname = 'public'
    ORDER BY tablename, policyname
  `);

  // FR4: Verifikasi data untuk backfill NEW-6 (040)
  await q('FR4 BACKFILL_TARGET_VERIFICATION', `
    SELECT
      dk.id AS claim_id,
      dk.anggota_id,
      dk.tanggal_meninggal,
      (dk.file_surat_kematian IS NOT NULL) AS ada_surat,
      (dk.file_sk_pensiun IS NOT NULL) AS ada_sk,
      EXISTS (SELECT 1 FROM anggota_kematian ak
              WHERE ak.anggota_id = dk.anggota_id AND ak.deleted_at IS NULL) AS sudah_punya_entry,
      a.status_anggota::text AS status_anggota,
      a.status_keanggotaan::text AS status_keanggotaan
    FROM dana_kematian dk
    JOIN anggota a ON a.id = dk.anggota_id
    WHERE dk.status_proses = 'selesai'
      AND dk.deleted_at IS NULL
      AND dk.anggota_id IS NOT NULL
      AND dk.tanggal_meninggal IS NOT NULL
      AND dk.file_surat_kematian IS NOT NULL
      AND dk.file_sk_pensiun IS NOT NULL
    ORDER BY dk.created_at
  `);

  // FR5: Semua klaim selesai → verifikasi tidak ada selain 2 target
  await q('FR5 SEMUA_KLAIM_SELESAI', `
    SELECT dk.id, dk.anggota_id, dk.status_proses::text,
           EXISTS (SELECT 1 FROM anggota_kematian ak
                   WHERE ak.anggota_id = dk.anggota_id AND ak.deleted_at IS NULL) AS punya_entry
    FROM dana_kematian dk
    WHERE dk.status_proses = 'selesai' AND dk.deleted_at IS NULL
  `);

  // FR6: Role default saat ini (untuk verifikasi 041)
  await q('FR6 ROLE_DEFAULT_SAAT_INI', `
    SELECT slug, name, "isDefault", "isProtected"
    FROM "UserRole"
    WHERE "isDefault" = true
  `);

  // FR7: Total user dengan role default (untuk verifikasi dampak 041)
  await q('FR7 USER_DENGAN_ROLE_DEFAULT', `
    SELECT r.slug, COUNT(u.id) AS jumlah_user
    FROM "UserRole" r
    LEFT JOIN "User" u ON u."roleId" = r.id
    GROUP BY r.slug
    HAVING COUNT(u.id) > 0
    ORDER BY r.slug
  `);

  // FR8: Storage — identifikasi URL publik di database
  await q('FR8 DAKEM_DOKUMEN_URL_COUNT', `
    SELECT
      COUNT(*) FILTER (WHERE file_sk_pensiun IS NOT NULL) AS sk_pensiun,
      COUNT(*) FILTER (WHERE file_surat_kematian IS NOT NULL) AS surat_kematian,
      COUNT(*) FILTER (WHERE file_surat_pernyataan_ahli_waris IS NOT NULL) AS surat_pernyataan,
      COUNT(*) FILTER (WHERE file_kartu_keluarga IS NOT NULL) AS kartu_keluarga,
      COUNT(*) FILTER (WHERE file_e_ktp IS NOT NULL) AS e_ktp,
      COUNT(*) FILTER (WHERE file_surat_nikah IS NOT NULL) AS surat_nikah,
      COUNT(*) FILTER (WHERE file_surat_keterangan IS NOT NULL) AS surat_keterangan,
      COUNT(*) FILTER (WHERE file_dokumen_pendukung IS NOT NULL) AS dok_pendukung,
      COUNT(*) FILTER (WHERE file_bukti_penyerahan IS NOT NULL) AS bukti_penyerahan,
      COUNT(*) FILTER (WHERE file_berita_acara IS NOT NULL) AS berita_acara
    FROM dana_kematian
    WHERE deleted_at IS NULL
  `);

  // FR9: anggota_kematian dokumen
  await q('FR9 ANGGOTA_KEMATIAN_DOK', `
    SELECT COUNT(*) FILTER (WHERE file_surat_kematian IS NOT NULL) AS surat_kematian,
           COUNT(*) AS total
    FROM anggota_kematian
    WHERE deleted_at IS NULL
  `);

  // FR10: Storage bucket policy (verifikasi dampak S5)
  await q('FR10 STORAGE_BUCKET_STATUS', `
    SELECT id, name, public,
           (SELECT COUNT(*) FROM storage.objects o WHERE o.bucket_id = b.id) AS object_count
    FROM storage.buckets b
    ORDER BY b.name
  `);

  await prisma.$disconnect();
  console.log('\n✅ Final pre-production review (READ-ONLY) selesai.');
}

main().catch((e) => {
  console.error('FATAL:', e);
  process.exit(1);
});
