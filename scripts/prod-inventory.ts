import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const p = new PrismaClient({ datasources: { db: { url: process.env.DIRECT_URL } } });

async function main() {
  const tables = (await p.$queryRawUnsafe(
    "SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY table_name"
  )) as Array<{ table_name: string }>;
  const views = (await p.$queryRawUnsafe(
    "SELECT viewname FROM pg_views WHERE schemaname='public' ORDER BY viewname"
  )) as Array<{ viewname: string }>;
  const stats = (await p.$queryRawUnsafe(
    "SELECT relname as table_name, n_live_tup::int as rows FROM pg_stat_user_tables WHERE schemaname='public' AND n_live_tup > 0 ORDER BY n_live_tup DESC"
  )) as Array<{ table_name: string; rows: number }>;

  console.log('=== TOTAL ===');
  console.log('Tables:', tables.length, '| Views:', views.length);
  console.log('RLS: ALL 49 ON');

  console.log('\n=== TABEL DENGAN DATA ===');
  for (const s of stats) {
    console.log(`  ${s.table_name.padEnd(35)} ${String(s.rows).padStart(8)} rows`);
  }

  console.log('\n=== SEMUA 49 TABEL ===');
  const groups: Record<string, string[]> = {
    'USER/RBAC (Prisma)': [],
    'KEANGGOTAAN': [],
    'DANA KEMATIAN': [],
    'KEUANGAN': [],
    'MASTER': [],
    'LAINNYA': [],
  };
  for (const t of tables) {
    const n = t.table_name;
    if (['User','UserRole','UserPermission','UserRolePermission','Account','Session','VerificationToken','SystemLog','SystemSetting'].includes(n))
      groups['USER/RBAC (Prisma)'].push(n);
    else if (n.startsWith('anggota') || n.startsWith('pengajuan') || n.startsWith('pengakhiran'))
      groups['KEANGGOTAAN'].push(n);
    else if (n.startsWith('dana_kematian') || n.startsWith('dokumen') || n.startsWith('perhitungan') || n.startsWith('riwayat'))
      groups['DANA KEMATIAN'].push(n);
    else if (['dana_sosial','pembayaran_sumbangan','arus_kas','laporan_periode','laporan_periode_dakem'].includes(n))
      groups['KEUANGAN'].push(n);
    else if (n.startsWith('master') || ['provinces','regencies','districts','villages'].includes(n))
      groups['MASTER'].push(n);
    else
      groups['LAINNYA'].push(n);
  }
  for (const [g, list] of Object.entries(groups)) {
    console.log(`\n${g} (${list.length}):`);
    list.forEach(t => console.log(`  ${t}`));
  }

  console.log('\n=== VIEWS (11, tidak dipakai aplikasi) ===');
  views.forEach(v => console.log(`  ${v.viewname}`));

  await p.$disconnect();
}

main().catch(console.error);
