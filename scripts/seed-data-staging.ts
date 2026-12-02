/**
 * STAGING SEED (bagian 2) — data dummy anggota, kematian, dakem.
 * WAJIB via: npm run staging:seed:data
 * Data DUMMY (NIK TEST*, "Anggota Test*") — tanpa PII nyata.
 */
import { PrismaClient } from '@prisma/client';

// ── Guard: hanya boleh via staging runner ──
if (process.env.SIPATEL_STAGING_ENV !== '1') {
  console.error('❌ Jalankan via: npm run staging:seed:data (bukan langsung).');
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
  console.log('🌱 STAGING DATA SEED — data dummy anggota/dakem\n');

  // 1. Anggota dummy
  console.log('1️⃣  Anggota dummy...');
  for (const a of TEST_ANGGOTA) {
    const n = await prisma.$executeRawUnsafe(
      `INSERT INTO anggota (nik, nama_anggota, kategori_anggota, status_anggota, status_mps, status_iuran, nama_cabang, posisi_kepengurusan, status_keanggotaan)
       VALUES ($1,$2,'biasa',$3::status_anggota_enum,'non_mps','iuran',$4,'Anggota','aktif')
       ON CONFLICT (nik) DO NOTHING`,
      a.nik, a.nama, a.status, a.cabang,
    );
    console.log(`   ${n > 0 ? '✅' : '⏭️ '} ${a.nik} ${a.nama} (${a.cabang})`);
  }

  // 2. Entry kematian (untuk gate NEW-6)
  console.log('\n2️⃣  Entry kematian TEST00000007...');
  await prisma.$executeRawUnsafe(
    `INSERT INTO anggota_kematian (anggota_id, tanggal_meninggal, metadata, dicatat_oleh)
     SELECT id, '2026-01-15'::date, '{"test": true}'::jsonb, 'seed:staging'
     FROM anggota WHERE nik = 'TEST00000007' ON CONFLICT DO NOTHING`,
  );
  console.log('   ✅ Entry kematian 2026-01-15');

  // 3. Klaim dakem selesai (DENGAN entry — lulus gate)
  console.log('\n3️⃣  Klaim selesai (dengan entry kematian)...');
  await prisma.$executeRawUnsafe(
    `INSERT INTO dana_kematian (anggota_id, nama_anggota, status_anggota, status_mps, tanggal_meninggal, cabang_asal_melapor, besaran_dana_kematian, nama_ahli_waris, status_ahli_waris, status_proses, claim_status, diklaim_oleh, diklaim_pada, waktu_0)
     SELECT id, nama_anggota,'pegawai','non_mps','2026-01-15'::date,'JAKARTA PUSAT',1500000,'Ahli Waris Test','istri','selesai','diklaim','seed:staging',NOW(),NOW()
     FROM anggota WHERE nik = 'TEST00000007'
     AND NOT EXISTS (SELECT 1 FROM dana_kematian dk WHERE dk.anggota_id = anggota.id)`,
  );
  console.log('   ✅ Klaim selesai');

  // 4. Klaim draft (TANPA entry — untuk test gate NEW-6)
  console.log('\n4️⃣  Klaim draft (tanpa entry kematian — target gate)...');
  await prisma.$executeRawUnsafe(
    `INSERT INTO dana_kematian (anggota_id, nama_anggota, status_anggota, status_mps, tanggal_meninggal, cabang_asal_melapor, besaran_dana_kematian, nama_ahli_waris, status_ahli_waris, status_proses, claim_status, diklaim_oleh, diklaim_pada, waktu_0)
     SELECT id, nama_anggota,'pegawai','non_mps','2026-02-01'::date,'JAKARTA TIMUR',2000000,'Ahli Waris Test 2','anak','draft','diklaim','seed:staging',NOW(),NOW()
     FROM anggota WHERE nik = 'TEST00000003'
     AND NOT EXISTS (SELECT 1 FROM dana_kematian dk WHERE dk.anggota_id = anggota.id)`,
  );
  console.log('   ✅ Klaim draft (target gate NEW-6)');

  // 5. Target backfill migration 040 (UUID production + data DUMMY)
  //    Dibuat agar migration 040 (ID spesifik) dapat diuji di staging.
  console.log('\n5️⃣  Target backfill 040 (UUID production, data dummy)...');
  await prisma.$executeRawUnsafe(
    `INSERT INTO anggota (id, nik, nama_anggota, kategori_anggota, status_anggota, status_mps, status_iuran, nama_cabang, posisi_kepengurusan, status_keanggotaan)
     VALUES ('25c161b3-96db-43af-b238-d38b25af6468','TEST00000090','Anggota Backfill A','biasa','meninggal','non_mps','iuran','JAKARTA PUSAT','Anggota','aktif')
     ON CONFLICT (id) DO NOTHING`,
  );
  await prisma.$executeRawUnsafe(
    `INSERT INTO anggota (id, nik, nama_anggota, kategori_anggota, status_anggota, status_mps, status_iuran, nama_cabang, posisi_kepengurusan, status_keanggotaan)
     VALUES ('81b8c607-04c4-4da5-bbf8-1d534b458958','TEST00000091','Anggota Backfill B','biasa','meninggal','non_mps','iuran','BANDUNG','Anggota','aktif')
     ON CONFLICT (id) DO NOTHING`,
  );
  await prisma.$executeRawUnsafe(
    `INSERT INTO dana_kematian (anggota_id, nama_anggota, status_anggota, status_mps, tanggal_meninggal, cabang_asal_melapor, besaran_dana_kematian, nama_ahli_waris, status_ahli_waris, status_proses, claim_status, diklaim_oleh, diklaim_pada, file_surat_kematian, file_sk_pensiun, waktu_0)
     SELECT '25c161b3-96db-43af-b238-d38b25af6468','Anggota Backfill A','pegawai','non_mps','2026-07-26','JAKARTA PUSAT',1500000,'Ahli Waris A','istri','selesai','diklaim','seed:staging',NOW(),'https://dummy.staging/surat-kematian-a.pdf','https://dummy.staging/sk-a.pdf',NOW()
     WHERE NOT EXISTS (SELECT 1 FROM dana_kematian WHERE anggota_id='25c161b3-96db-43af-b238-d38b25af6468')`,
  );
  await prisma.$executeRawUnsafe(
    `INSERT INTO dana_kematian (anggota_id, nama_anggota, status_anggota, status_mps, tanggal_meninggal, cabang_asal_melapor, besaran_dana_kematian, nama_ahli_waris, status_ahli_waris, status_proses, claim_status, diklaim_oleh, diklaim_pada, file_surat_kematian, file_sk_pensiun, waktu_0)
     SELECT '81b8c607-04c4-4da5-bbf8-1d534b458958','Anggota Backfill B','pegawai','non_mps','2023-07-05','BANDUNG',2000000,'Ahli Waris B','anak','selesai','diklaim','seed:staging',NOW(),'https://dummy.staging/surat-kematian-b.pdf','https://dummy.staging/sk-b.pdf',NOW()
     WHERE NOT EXISTS (SELECT 1 FROM dana_kematian WHERE anggota_id='81b8c607-04c4-4da5-bbf8-1d534b458958')`,
  );
  console.log('   ✅ 2 anggota + 2 klaim selesai (target backfill)');

  // 6. Klaim berstatus 'laporan' TANPA entry kematian (target gate NEW-6 via laporan→selesai)
  await prisma.$executeRawUnsafe(
    `INSERT INTO dana_kematian (anggota_id, nama_anggota, status_anggota, status_mps, tanggal_meninggal, cabang_asal_melapor, besaran_dana_kematian, nama_ahli_waris, status_ahli_waris, status_proses, claim_status, diklaim_oleh, diklaim_pada, waktu_0)
     SELECT id, nama_anggota,'pegawai','non_mps','2026-03-01'::date,'JAKARTA TIMUR',1000000,'Ahli Waris 4','anak','laporan','diklaim','seed:staging',NOW(),NOW()
     FROM anggota WHERE nik='TEST00000004'
     AND NOT EXISTS (SELECT 1 FROM dana_kematian dk WHERE dk.anggota_id = anggota.id)`,
  );
  console.log('   ✅ Klaim status laporan (TANPA entry — target gate NEW-6)');

  console.log('\n✅ STAGING DATA SEED SELESAI\n');
  await prisma.$disconnect();
}

main().catch((e) => { console.error('❌ SEED ERROR:', e); process.exit(1); });
