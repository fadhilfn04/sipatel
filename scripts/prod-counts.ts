import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const p = new PrismaClient({ datasources: { db: { url: process.env.DIRECT_URL } } });

async function main() {
  const q = (s: string) => p.$queryRawUnsafe<Array<{ c: number }>>(s);
  const r = {
    UserRole: (await q('SELECT COUNT(*)::int c FROM "UserRole"'))[0].c,
    UserPermission: (await q('SELECT COUNT(*)::int c FROM "UserPermission"'))[0].c,
    UserRolePermission: (await q('SELECT COUNT(*)::int c FROM "UserRolePermission"'))[0].c,
    nik_kepemilikan: (await q('SELECT COUNT(*)::int c FROM nik_kepemilikan'))[0].c,
    riwayat_proses_dakem: (await q('SELECT COUNT(*)::int c FROM riwayat_proses_dakem'))[0].c,
    audit_dana_kematian: (await q('SELECT COUNT(*)::int c FROM audit_dana_kematian'))[0].c,
    dana_kematian_status_log: (await q('SELECT COUNT(*)::int c FROM dana_kematian_status_log'))[0].c,
  };
  console.log(JSON.stringify(r));
  await p.$disconnect();
}
main();
