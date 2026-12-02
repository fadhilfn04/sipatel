/**
 * FASE 1 — Prasyarat RLS: verifikasi atribut role (READ-ONLY).
 * Menjawab: apakah role `postgres` (dipakai Prisma/NextAuth) dan `service_role`
 * memiliki bypassrls? Jika ya, enable RLS tidak akan mengganggu Prisma.
 * Usage: npx tsx scripts/verify-phase1-role-attrs.ts
 */
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const directUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
const prisma = new PrismaClient(
  directUrl ? { datasources: { db: { url: directUrl } } } : undefined,
);

async function main() {
  const roles = await prisma.$queryRawUnsafe<Array<{
    rolname: string;
    rolbypassrls: boolean;
    rolsuper: boolean;
  }>>(`
    SELECT rolname, rolbypassrls, rolsuper
    FROM pg_roles
    WHERE rolname IN ('postgres', 'anon', 'authenticated', 'service_role')
    ORDER BY rolname
  `);
  console.log(JSON.stringify(roles, null, 2));

  // Default privileges: siapa yang dapat GRANT pada tabel baru di public?
  const defprivs = await prisma.$queryRawUnsafe<Array<{
    grantee: string;
    privilege_type: string;
  }>>(`
    SELECT grantee, privilege_type
    FROM aclexplode(
      (SELECT defaclacl FROM pg_default_acl da
       JOIN pg_namespace n ON n.oid = da.defaclnamespace
       WHERE n.nspname = 'public' AND defaclobjtype = 'r')
    ) AS x(grantor, grantee, privilege, grantable)
    ORDER BY grantee, privilege_type
  `);
  console.log('\nDefault privileges (tabel baru, skema public):');
  console.log(JSON.stringify(defprivs, null, 2));

  await prisma.$disconnect();
}

main().catch((e) => {
  console.error('FATAL:', e);
  process.exit(1);
});
