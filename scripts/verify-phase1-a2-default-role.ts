/**
 * FASE 1 — Analisis A2: role default (dipakai Google auto-signup). READ-ONLY.
 * Usage: npx tsx scripts/verify-phase1-a2-default-role.ts
 */
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const directUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
const prisma = new PrismaClient(
  directUrl ? { datasources: { db: { url: directUrl } } } : undefined,
);

const rep = (_k: string, v: unknown) => (typeof v === 'bigint' ? Number(v) : v);

async function main() {
  const roles = await prisma.$queryRawUnsafe(`
    SELECT r.slug, r.name, r."isDefault", COUNT(urp."permissionId") AS permission_count
    FROM "UserRole" r
    LEFT JOIN "UserRolePermission" urp ON urp."roleId" = r.id
    GROUP BY r.slug, r.name, r."isDefault"
    ORDER BY r."isDefault" DESC, r.slug
  `);
  console.log('===== ROLE (isDefault + jumlah permission) =====');
  console.log(JSON.stringify(roles, rep, 2));

  const users = await prisma.$queryRawUnsafe(`
    SELECT COUNT(*) AS total_user,
           COUNT(*) FILTER (WHERE password = '') AS user_oauth_tanpa_password
    FROM "User"
  `);
  console.log('\n===== USER (total & OAuth tanpa password) =====');
  console.log(JSON.stringify(users, rep, 2));

  await prisma.$disconnect();
}

main().catch((e) => {
  console.error('FATAL:', e);
  process.exit(1);
});
