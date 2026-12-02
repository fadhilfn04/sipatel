/**
 * STAGING SEED — test accounts & role pendaftar.
 * =====================================================
 * WAJIB dijalankan via: npm run staging:seed:accounts
 * (staging runner memuat .env.staging.local + safety guard).
 * Script ini MENOLAK berjalan tanpa penanda staging — mencegah
 * tidak sengaja memakai .env production.
 */
import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';

// ── Guard: hanya boleh via staging runner ──
if (process.env.SIPATEL_STAGING_ENV !== '1') {
  console.error('❌ Jalankan via: npm run staging:seed:accounts (bukan langsung).');
  process.exit(1);
}
const expectedRef = (process.env.SIPATEL_STAGING_PROJECT_REF || '').toLowerCase();
const dbUrlGuarded = process.env.DATABASE_URL || '';
const identityOk =
  !!expectedRef &&
  (dbUrlGuarded.includes(`postgres.${expectedRef}`) ||
    dbUrlGuarded.includes(`db.${expectedRef}.supabase.`));
if (!identityOk) {
  console.error('❌ Koneksi tidak menunjuk STAGING_SUPABASE_PROJECT_REF. Dibatalkan.');
  process.exit(1);
}

const prisma = new PrismaClient();
const TEST_PASSWORD = 'Staging2026!';

const TEST_ACCOUNTS = [
  { email: 'admin@staging.sipatel.test', name: 'Admin Staging', roleSlug: 'administrator' },
  { email: 'pp_kepala@staging.sipatel.test', name: 'Kepala PP', roleSlug: 'pp_kepala' },
  { email: 'pp_staff@staging.sipatel.test', name: 'Staff PP', roleSlug: 'pp_staff' },
  { email: 'pc_kepala@staging.sipatel.test', name: 'Kepala PC', roleSlug: 'pc_kepala' },
  { email: 'pc_staff@staging.sipatel.test', name: 'Staff PC', roleSlug: 'pc_staff' },
  { email: 'pendaftar@staging.sipatel.test', name: 'Pendaftar Baru', roleSlug: 'pendaftar' },
];

const TEST_ANGGOTA = [
  { nik: 'TEST00000001', nama: 'Anggota Test 01', cabang: 'JAKARTA PUSAT', status: 'pegawai' },
  { nik: 'TEST00000002', nama: 'Anggota Test 02', cabang: 'JAKARTA PUSAT', status: 'pegawai' },
  { nik: 'TEST00000003', nama: 'Anggota Test 03', cabang: 'JAKARTA TIMUR', status: 'pegawai' },
  { nik: 'TEST00000004', nama: 'Anggota Test 04', cabang: 'JAKARTA TIMUR', status: 'pegawai' },
  { nik: 'TEST00000005', nama: 'Anggota Test 05', cabang: 'BANDUNG', status: 'pegawai' },
  { nik: 'TEST00000006', nama: 'Anggota Test 06', cabang: 'BANDUNG', status: 'pegawai' },
  { nik: 'TEST00000007', nama: 'Anggota Meninggal', cabang: 'JAKARTA PUSAT', status: 'meninggal' },
  { nik: 'TEST00000008', nama: 'Anggota Berhenti', cabang: 'JAKARTA TIMUR', status: 'pegawai' },
  { nik: 'TEST00000009', nama: 'Anggota Ahli Waris', cabang: 'JAKARTA PUSAT', status: 'pegawai' },
  { nik: 'TEST00000010', nama: 'Anggota Lain Cabang', cabang: 'SURABAYA', status: 'pegawai' },
];

async function main() {
  console.log('🌱 STAGING SEED — test accounts & data dummy\n');
  const dbUrl = process.env.DATABASE_URL || '';
  console.log(`   DB host: ${dbUrl.split('@')[1]?.split('/')[0] || 'unknown'}`);
  console.log('   ⚠️  Pastikan STAGING, bukan production!\n');

  // 1. Role pendaftar
  console.log('1️⃣  Role "pendaftar"...');
  await prisma.userRole.upsert({
    where: { slug: 'pendaftar' },
    update: {},
    create: {
      slug: 'pendaftar',
      name: 'Pendaftar (Menunggu Verifikasi)',
      description: 'Role default signup — TANPA permission operasional.',
      isProtected: true,
      isDefault: true,
    },
  });
  await prisma.userRole.updateMany({
    where: { slug: 'user', isDefault: true },
    data: { isDefault: false },
  });

  // 1b. RBAC bootstrap staging: permissions + roles + mapping kapabilitas.
  //     (Permukaan produksi TIDAK disentuh; ini hanya data uji staging.)
  console.log('1️⃣b Permissions + roles RBAC staging...');
  const PERMS = [
    'access_keanggotaan', 'view_keanggotaan', 'manage_keanggotaan',
    'history_anggota_view', 'history_anggota_manage',
    'manage_kematian_anggota', 'manage_pengakhiran_keanggotaan', 'manage_perubahan_kepengurusan',
    'audit_trail_view', 'audit_trail_export', 'audit_trail_manage',
    'access_dana_kematian', 'manage_dana_kematian',
    'dana_kematian.manage_pc', 'dana_kematian.verify_pp',
    'access_dana_social', 'manage_dana_social',
    'access_keuangan', 'manage_laporan_keuangan', 'view_iuran', 'manage_iuran',
    'access_surat', 'manage_surat',
    'access_user_management', 'manage_users', 'manage_roles', 'manage_permissions',
    'access_settings', 'manage_system', 'all_access',
  ];
  for (const slug of PERMS) {
    await prisma.userPermission.upsert({
      where: { slug },
      update: {},
      create: { slug, name: slug, description: `staging:${slug}` },
    });
  }

  const ROLE_DEFS: Array<{ slug: string; name: string; perms: string[]; protected?: boolean }> = [
    { slug: 'administrator', name: 'Administrator', perms: ['all_access'], protected: true },
    {
      slug: 'pp_kepala',
      name: 'Kepala PP',
      perms: [
        'access_keanggotaan', 'view_keanggotaan', 'manage_keanggotaan',
        'access_dana_kematian', 'manage_dana_kematian', 'dana_kematian.verify_pp',
        'access_keuangan', 'manage_laporan_keuangan', 'view_iuran', 'manage_iuran',
        'audit_trail_view',
      ],
      protected: true,
    },
    {
      slug: 'pp_staff',
      name: 'Staff PP',
      perms: [
        'view_keanggotaan', 'access_dana_kematian', 'manage_dana_kematian',
        'dana_kematian.verify_pp', 'audit_trail_view',
      ],
      protected: true,
    },
    {
      slug: 'pc_kepala',
      name: 'Kepala PC',
      perms: [
        'access_keanggotaan', 'view_keanggotaan', 'manage_keanggotaan',
        'access_dana_kematian', 'manage_dana_kematian', 'dana_kematian.manage_pc',
      ],
      protected: true,
    },
    {
      slug: 'pc_staff',
      name: 'Staff PC',
      perms: [
        'access_keanggotaan', 'view_keanggotaan',
        'access_dana_kematian', 'manage_dana_kematian', 'dana_kematian.manage_pc',
      ],
      protected: true,
    },
    { slug: 'user', name: 'User Data', perms: ['access_keanggotaan', 'view_keanggotaan', 'manage_keanggotaan'] },
  ];

  for (const def of ROLE_DEFS) {
    const role = await prisma.userRole.upsert({
      where: { slug: def.slug },
      update: {},
      create: {
        slug: def.slug,
        name: def.name,
        description: `staging role ${def.slug}`,
        isProtected: def.protected ?? false,
        isDefault: false,
      },
    });
    for (const p of def.perms) {
      const perm = await prisma.userPermission.findUnique({ where: { slug: p } });
      if (!perm) continue;
      await prisma.userRolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: perm.id } },
        update: {},
        create: { roleId: role.id, permissionId: perm.id },
      });
    }
  }
  console.log(`   ✅ ${PERMS.length} permission, ${ROLE_DEFS.length} role + mapping`);

  // 2. Test accounts
  console.log('2️⃣  Test accounts...');
  const hashedPassword = await bcrypt.hash(TEST_PASSWORD, 10);
  for (const account of TEST_ACCOUNTS) {
    const role = await prisma.userRole.findUnique({ where: { slug: account.roleSlug } });
    if (!role) {
      console.log(`   ⚠️  Role "${account.roleSlug}" belum ada — skip ${account.email}`);
      continue;
    }
    await prisma.user.upsert({
      where: { email: account.email },
      update: { roleId: role.id, status: 'ACTIVE' },
      create: {
        email: account.email,
        name: account.name,
        password: hashedPassword,
        status: 'ACTIVE',
        roleId: role.id,
        emailVerifiedAt: new Date(),
      },
    });
    console.log(`   ✅ ${account.email} (${account.roleSlug})`);
  }

  console.log(`\n📋 Password semua akun: ${TEST_PASSWORD}`);
  await prisma.$disconnect();
}

main().catch((e) => { console.error('❌ SEED ERROR:', e); process.exit(1); });
