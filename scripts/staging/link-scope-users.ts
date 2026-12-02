/**
 * STAGING — link user uji ke record anggota (untuk uji scope cabang S3).
 * WAJIB via: node scripts/staging/run-with-staging-env.mjs -- npx tsx scripts/staging/link-scope-users.ts
 */
import { PrismaClient } from '@prisma/client';

if (process.env.SIPATEL_STAGING_ENV !== '1') {
  console.error('❌ Jalankan via staging runner.');
  process.exit(1);
}

const prisma = new PrismaClient({ datasources: { db: { url: process.env.DIRECT_URL } } });

async function main() {
  const user = await prisma.user.findUnique({ where: { email: 'pc_staff@staging.sipatel.test' } });
  if (!user) {
    console.error('❌ pc_staff user tidak ada — jalankan seed:accounts dulu.');
    process.exit(1);
  }
  await prisma.$executeRawUnsafe(`UPDATE anggota SET user_id = $1::uuid WHERE nik = 'TEST00000003'`, user.id);
  console.log('✅ pc_staff@staging → anggota TEST00000003 (JAKARTA TIMUR) untuk uji scope S3.');
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error('❌', e instanceof Error ? e.message : e);
  await prisma.$disconnect().catch(() => {});
  process.exit(1);
});
