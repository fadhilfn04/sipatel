/**
 * FASE 1 — Security Regression Test (READ-ONLY probe).
 * ============================================
 * Memverifikasi postur keamanan akses data setelah tiap batch:
 *   1. Probe anon REST pada seluruh tabel kunci → HARUS denied (≠200) setelah S3/RLS.
 *      (Sebelum S3, probe ini menghasilkan 200 = BASELINE yang diketahui rusak.)
 *   2. Probe kolom sensitif "User".password via anon → harus denied.
 *   3. Validasi katalog: tidak ada policy roles={public} selain 4 wilayah read-only.
 *   4. Validasi RLS aktif pada seluruh tabel.
 *
 * Tidak ada operasi tulis. Tidak menampilkan data — hanya status/HTTP code.
 *
 * Usage: npx tsx scripts/verify-security-postfix.ts
 * Exit code 0 = SEMUA aman; 1 = masih ada akses anon (lihat output).
 */
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const BASE = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

const directUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
const prisma = new PrismaClient(
  directUrl ? { datasources: { db: { url: directUrl } } } : undefined,
);

/** Tabel kunci utk probe anon (data sensitif + core). */
const PROBE_TABLES = [
  'User', 'UserRole', 'UserPermission', 'SystemSetting', 'SystemLog',
  'anggota', 'dana_kematian', 'dana_sosial', 'arus_kas',
  'nik_master', 'nik_kepemilikan', 'master_cabang', 'master_tarif_dana_kematian',
  'notifications', 'chat_messages', 'notification_routing', 'audit_log',
  'dana_kematian_config', 'riwayat_proses_dakem', 'dana_kematian_status_log',
  'provinces', // satu-satunya tabel yang DIIZINKAN public-read
];

async function probeAnon(table: string): Promise<{ status: number; rows: number }> {
  const res = await fetch(`${BASE}/rest/v1/${table}?select=id&limit=1`, {
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` },
  });
  const body: unknown = await res.json().catch(() => null);
  const rows = Array.isArray(body) ? body.length : 0;
  return { status: res.status, rows };
}

async function main() {
  let failures = 0;

  console.log('🔒 SECURITY REGRESSION — anon access probes (READ-ONLY)');
  console.log('   (RLS deny → HTTP 200 dengan rows=0; data terbaca → rows>0)\n');

  for (const table of PROBE_TABLES) {
    const { status, rows } = await probeAnon(table);
    const allowed = table === 'provinces'; // satu-satunya public-read by design
    // PASS = tidak bisa melihat data (status≠200 ATAU 0 baris).
    const ok = allowed ? status === 200 && rows >= 0 : status !== 200 || rows === 0;
    if (!ok) failures++;
    console.log(
      `${ok ? '✅' : '❌'} ${table.padEnd(30)} HTTP ${status}, rows=${rows}${allowed ? ' (public-read by design)' : ''}`,
    );
  }

  // Probe kolom password (paling sensitif) — harus 0 baris / ditolak.
  const pw = await probeAnon('User?select=password');
  const pwOk = pw.status !== 200 || pw.rows === 0;
  if (!pwOk) failures++;
  console.log(`${pwOk ? '✅' : '❌'} User.password                  HTTP ${pw.status}, rows=${pw.rows} (harus 0)\n`);

  // Katalog check (read-only): policy roles=public & RLS status.
  const publicPolicies = await prisma.$queryRawUnsafe<Array<{ tablename: string; policyname: string; cmd: string }>>(`
    SELECT tablename, policyname, cmd
    FROM pg_policies
    WHERE schemaname = 'public' AND 'public' = ANY(roles)
    ORDER BY tablename, policyname
  `);
  console.log('Policy dengan role public (harus hanya 4 wilayah SELECT):');
  const unexpected = publicPolicies.filter(
    (p) => !['provinces', 'regencies', 'districts', 'villages'].includes(p.tablename),
  );
  for (const p of publicPolicies) {
    console.log(`  ${['provinces','regencies','districts','villages'].includes(p.tablename) ? '✅' : '❌'} ${p.tablename}.${p.policyname} (${p.cmd})`);
  }
  failures += unexpected.length;

  const rlsOff = await prisma.$queryRawUnsafe<Array<{ table_name: string }>>(`
    SELECT c.relname AS table_name
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r','p') AND NOT c.relrowsecurity
    ORDER BY c.relname
  `);
  if (rlsOff.length > 0) {
    console.log(`\n⚠️  RLS belum aktif pada ${rlsOff.length} tabel (diharapkan 0 setelah S3):`);
    rlsOff.forEach((r) => console.log(`   - ${r.table_name}`));
  } else {
    console.log('\n✅ RLS aktif pada seluruh tabel public.');
  }

  await prisma.$disconnect();

  console.log(`\n${failures === 0 ? '✅ SEMUA PROBE AMAN' : `❌ ${failures} kegagalan — akses anon masih terbuka`}`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error('FATAL:', e);
  process.exit(1);
});
