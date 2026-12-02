/**
 * STAGING — Verifikasi database staging KOSONG sebelum `prisma db push`.
 * READ-ONLY. Menolak (exit 1) bila ada tabel di schema public (risiko destruktif).
 * Wajib dijalankan melalui scripts/staging/run-with-staging-env.mjs (env staging).
 */
import { PrismaClient } from '@prisma/client';

// Guard penanda: hanya boleh dijalankan lewat staging runner.
if (process.env.SIPATEL_STAGING_ENV !== '1') {
  console.error('❌ Jalankan via: npm run staging:db:empty-check (bukan langsung).');
  process.exit(1);
}

const expectedRef = (process.env.SIPATEL_STAGING_PROJECT_REF || '').toLowerCase();
const dbUrl = process.env.DIRECT_URL || process.env.DATABASE_URL || '';

// Defense in depth: verifikasi koneksi memang menunjuk project staging.
// Menerima dua format Supabase: pooler (`postgres.<ref>@…`) dan
// direct (`postgres@db.<ref>.supabase.co`).
const identityOk =
  !!expectedRef &&
  (dbUrl.includes(`postgres.${expectedRef}`) || dbUrl.includes(`db.${expectedRef}.supabase.`));
if (!identityOk) {
  console.error('❌ Koneksi tidak menunjuk ke STAGING_SUPABASE_PROJECT_REF. Dibatalkan.');
  process.exit(1);
}

const prisma = new PrismaClient({ datasources: { db: { url: dbUrl } } });

async function main() {
  const rows = await prisma.$queryRawUnsafe<Array<{ table_name: string }>>(
    `SELECT table_name
     FROM information_schema.tables
     WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
     ORDER BY table_name`,
  );

  console.log(`[staging-empty-check] Jumlah tabel di schema public: ${rows.length}`);

  if (rows.length > 0) {
    console.error('[staging-empty-check] ❌ DATABASE STAGING TIDAK KOSONG.');
    console.error('   Tabel yang ada:');
    rows.slice(0, 30).forEach((r) => console.error(`     - ${r.table_name}`));
    if (rows.length > 30) console.error(`     ... dan ${rows.length - 30} lainnya`);
    console.error(
      '\n   `prisma db push` DIBLOKIR untuk mencegah perubahan destruktif.\n' +
        '   Gunakan project Supabase staging baru yang masih kosong.',
    );
    process.exit(1);
  }

  console.log('[staging-empty-check] ✅ Database staging kosong — aman untuk prisma db push.');
  await prisma.$disconnect();
  process.exit(0);
}

main().catch(async (e) => {
  console.error('[staging-empty-check] ❌ Gagal memeriksa database:', e instanceof Error ? e.message : e);
  await prisma.$disconnect().catch(() => {});
  process.exit(1);
});
