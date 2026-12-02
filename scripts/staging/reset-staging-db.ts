/**
 * STAGING — Reset schema public (KHUSUS STAGING, guarded).
 * Dipakai hanya untuk membersihkan sisa bootstrap yang gagal di tengah jalan.
 * WAJIB: via npm run staging:reset -- --yes
 */
import { PrismaClient } from '@prisma/client';

const guard = process.env.SIPATEL_STAGING_ENV === '1';
const ref = (process.env.SIPATEL_STAGING_PROJECT_REF || '').toLowerCase();
const url = process.env.DIRECT_URL || process.env.DATABASE_URL || '';
const identityOk = !!ref && (url.includes(`postgres.${ref}`) || url.includes(`db.${ref}.supabase.`));
const confirmed = process.argv.includes('--yes');

if (!guard || !identityOk) {
  console.error('❌ Bukan environment staging terverifikasi. Dibatalkan.');
  process.exit(1);
}
if (!confirmed) {
  console.error('❌ Tambahkan --yes (npm run staging:reset -- --yes). Dibatalkan.');
  process.exit(1);
}

const prisma = new PrismaClient({ datasources: { db: { url } } });

async function main() {
  console.log(`[staging-reset] Reset schema public di project staging: ${ref}`);
  // Drop & recreate schema public (staging hanya berisi seed/skema uji).
  await prisma.$executeRawUnsafe('DROP SCHEMA IF EXISTS public CASCADE');
  await prisma.$executeRawUnsafe('CREATE SCHEMA public');
  // Kembalikan grant default Supabase agar API/storage tetap berfungsi.
  await prisma.$executeRawUnsafe('GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role');
  await prisma.$executeRawUnsafe('GRANT ALL ON SCHEMA public TO postgres');
  await prisma.$executeRawUnsafe('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO postgres, anon, authenticated, service_role');
  await prisma.$executeRawUnsafe('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres, anon, authenticated, service_role');
  await prisma.$executeRawUnsafe('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO postgres, anon, authenticated, service_role');
  console.log('[staging-reset] ✅ Schema public di-reset (kosong).');
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error('[staging-reset] ❌ Gagal:', e instanceof Error ? e.message : e);
  await prisma.$disconnect().catch(() => {});
  process.exit(1);
});
