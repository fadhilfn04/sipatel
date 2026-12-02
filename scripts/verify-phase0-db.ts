/**
 * FASE 0 — Database Verification (READ-ONLY)
 * ===========================================
 * Memverifikasi temuan audit SIPATEL_TECHNICAL_OPTIMIZATION_AUDIT.md
 * terhadap database produksi Supabase.
 *
 * SAFETY CONTRACT:
 *  - HANYA menjalankan SELECT terhadap katalog sistem (pg_class, pg_policies,
 *    pg_indexes, information_schema) dan COUNT(*) per tabel.
 *  - TIDAK ADA INSERT / UPDATE / DELETE / ALTER / DROP / DDL / DML apa pun.
 *  - Probe REST memakai anon key dengan GET + limit=1 (read-only).
 *
 * Usage: npx tsx scripts/verify-phase0-db.ts
 */

import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

// Gunakan DIRECT_URL (bukan pgbouncer) agar query katalog stabil.
const directUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
const prisma = new PrismaClient(
  directUrl ? { datasources: { db: { url: directUrl } } } : undefined,
);

const jsonReplacer = (_k: string, v: unknown) =>
  typeof v === 'bigint' ? Number(v) : v;

function log(name: string, payload: unknown) {
  console.log(`\n===== ${name} =====`);
  console.log(JSON.stringify(payload, jsonReplacer, 2));
}

async function q(name: string, sql: string): Promise<unknown[]> {
  try {
    const rows = await prisma.$queryRawUnsafe(sql);
    log(name, rows);
    return rows as unknown[];
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    console.log(`\n===== ${name} =====\nERROR: ${msg}`);
    return [];
  }
}

async function rowCount(tableName: string): Promise<number | null> {
  const exists = await prisma.$queryRawUnsafe<Array<{ ok: boolean }>>(
    `SELECT to_regclass('public.${tableName}') IS NOT NULL AS ok`,
  );
  if (!exists[0]?.ok) return null;
  const rows = await prisma.$queryRawUnsafe<Array<{ c: bigint }>>(
    `SELECT COUNT(*) AS c FROM public.${tableName}`,
  );
  return Number(rows[0]?.c ?? 0);
}

async function probeAnon(table: string, selectCol: string): Promise<void> {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
  if (!base || !key) {
    console.log(`\n===== PROBE(anon) ${table} =====\nSKIPPED: env missing`);
    return;
  }
  try {
    const res = await fetch(
      `${base}/rest/v1/${table}?select=${selectCol}&limit=1`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` } },
    );
    const body: unknown = await res.json();
    let info: string;
    if (Array.isArray(body)) {
      info = `rows=${body.length}${body.length > 0 ? ' (DATA TERBACA)' : ' (kosong)'}`;
    } else {
      const obj = body as Record<string, unknown>;
      info = `code=${obj.code ?? '?'} message=${String(obj.message ?? '').slice(0, 100)}`;
    }
    console.log(`\n===== PROBE(anon) ${table} =====\nHTTP ${res.status} — ${info}`);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    console.log(`\n===== PROBE(anon) ${table} =====\nFETCH-ERROR: ${msg}`);
  }
}

async function main() {
  console.log('🔍 FASE 0 — READ-ONLY Database Verification');
  console.log(`Target: ${process.env.NEXT_PUBLIC_SUPABASE_URL || '(env)'}`);

  // G1 — Inventory objek skema public
  await q('G1 OBJECTS', `
    SELECT table_name, table_type
    FROM information_schema.tables
    WHERE table_schema = 'public'
    ORDER BY table_name
  `);

  // G2 — Status RLS per tabel
  await q('G2 RLS_STATUS', `
    SELECT c.relname AS table_name,
           c.relrowsecurity AS rls_enabled,
           c.relforcerowsecurity AS force_rls
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
    ORDER BY c.relname
  `);

  // G3 — Policy RLS (public + storage)
  await q('G3 POLICIES', `
    SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
    FROM pg_policies
    WHERE schemaname IN ('public', 'storage')
    ORDER BY schemaname, tablename, policyname
  `);

  // G4 — Privilege anon/authenticated per tabel (grant level, di luar RLS)
  await q('G4 TABLE_PRIVILEGES', `
    SELECT t.table_name,
      has_table_privilege('anon', format('public.%I', t.table_name), 'SELECT') AS anon_sel,
      has_table_privilege('anon', format('public.%I', t.table_name), 'INSERT') AS anon_ins,
      has_table_privilege('anon', format('public.%I', t.table_name), 'UPDATE') AS anon_upd,
      has_table_privilege('anon', format('public.%I', t.table_name), 'DELETE') AS anon_del,
      has_table_privilege('authenticated', format('public.%I', t.table_name), 'SELECT') AS auth_sel,
      has_table_privilege('authenticated', format('public.%I', t.table_name), 'INSERT') AS auth_ins,
      has_table_privilege('authenticated', format('public.%I', t.table_name), 'UPDATE') AS auth_upd,
      has_table_privilege('authenticated', format('public.%I', t.table_name), 'DELETE') AS auth_del
    FROM information_schema.tables t
    WHERE t.table_schema = 'public' AND t.table_type = 'BASE TABLE'
    ORDER BY t.table_name
  `);

  // G5 — Row count tabel kunci (kandidat dead + core)
  const countTargets = [
    'anggota_backup_002', 'dokumen_kematian', 'perhitungan_dana_kematian',
    'audit_dana_kematian', 'anggota_history', 'business_rule_documentation',
    'batch_operation_log', 'audit_log', 'audit_table_config',
    'anggota', 'dana_kematian', 'notifications', 'chat_messages',
    'riwayat_proses_dakem', 'dana_sosial', 'pembayaran_sumbangan',
    'arus_kas', 'laporan_periode', 'laporan_periode_dakem',
    'anggota_perubahan', 'anggota_kematian', 'pengakhiran_keanggotaan',
    'anggota_kepengurusan', 'pengajuan_mutasi_cabang', 'anggota_rekening',
    'anggota_mutasi', 'nik_master', 'nik_kepemilikan',
    'master_cabang', 'dana_kematian_config', 'notification_routing',
  ];
  const counts: Record<string, number | string | null> = {};
  for (const t of countTargets) {
    try {
      counts[t] = await rowCount(t);
    } catch {
      counts[t] = 'ERROR';
    }
  }
  log('G5 ROW_COUNTS', counts);

  // G6 — Struktur laporan_periode_dakem (schema drift check)
  await q('G6A LAPORAN_PERIODE_DAKEM_COLUMNS', `
    SELECT column_name, data_type, is_nullable
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'laporan_periode_dakem'
    ORDER BY ordinal_position
  `);
  await q('G6B LAPORAN_PERIODE_DAKEM_INDEXES', `
    SELECT indexname, indexdef FROM pg_indexes
    WHERE schemaname = 'public' AND tablename = 'laporan_periode_dakem'
  `);

  // G7 — Views
  await q('G7 VIEWS', `
    SELECT viewname FROM pg_views WHERE schemaname = 'public' ORDER BY viewname
  `);

  // G8 — Index pada anggota (user_id index check)
  await q('G8 ANGGOTA_INDEXES', `
    SELECT indexname, indexdef FROM pg_indexes
    WHERE schemaname = 'public' AND tablename = 'anggota'
    ORDER BY indexname
  `);

  // G9 — dana_kematian jumlah kolom + kolom duplikat semantik
  await q('G9A DAKEM_COLUMN_COUNT', `
    SELECT COUNT(*) AS total_columns
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'dana_kematian'
  `);
  await q('G9B DAKEM_SEMANTIC_DUP_COLS', `
    SELECT column_name FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'dana_kematian'
      AND column_name IN ('waktu_0','waktu_7','is_validated_pc','is_validated_pp',
        'is_approved','is_funds_transferred','is_delivered','is_reported',
        'rejection_reason','rejection_category','can_resubmit','resubmission_deadline',
        'alasan_penolakan','dokumen_kurang','pusat_catatan_verifikasi',
        'metode_penyaluran','metode_penyaluran_actual','claim_status',
        'document_metadata','file_surat_keterangan','data_perubahan','tarif_id')
    ORDER BY column_name
  `);

  // G10 — Trigger (audit trigger attach + trigger lama aktif/tidak)
  await q('G10 TRIGGERS', `
    SELECT event_object_table AS table_name, trigger_name,
           event_manipulation AS event, action_timing
    FROM information_schema.triggers
    WHERE trigger_schema = 'public'
    ORDER BY event_object_table, trigger_name, event_manipulation
  `);

  // G11 — Enum values + pemakaian posisi_kepengurusan_enum
  await q('G11A ENUM_VALUES', `
    SELECT t.typname AS enum_name, e.enumlabel AS value
    FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid
    WHERE t.typnamespace = 'public'::regnamespace
    ORDER BY t.typname, e.enumsortorder
  `);
  await q('G11B POSISI_KEPENGURUSAN_ENUM_USAGE', `
    SELECT c.relname AS table_name, a.attname AS column_name
    FROM pg_attribute a
    JOIN pg_class c ON c.oid = a.attrelid
    JOIN pg_type t ON t.oid = a.atttypid
    WHERE t.typname = 'posisi_kepengurusan_enum'
      AND a.attnum > 0 AND NOT a.attisdropped
  `);

  // G12 — Functions di skema public
  await q('G12 FUNCTIONS', `
    SELECT p.proname FROM pg_proc p
    WHERE p.pronamespace = 'public'::regnamespace
    ORDER BY p.proname
  `);

  // G13 — Jumlah user Supabase auth (konteks risiko role 'authenticated')
  await q('G13 AUTH_USERS', `
    SELECT COUNT(*) AS auth_users FROM auth.users
  `);

  // G14 — Ekstensi (pg_trgm untuk pencarian nama)
  await q('G14 EXTENSIONS', `
    SELECT extname FROM pg_extension ORDER BY extname
  `);

  // G15 — Storage buckets
  await q('G15 STORAGE_BUCKETS', `
    SELECT id, name, public FROM storage.buckets ORDER BY name
  `);

  // G16 — Kolom kunci anggota (verifikasi enhancement migrations)
  await q('G16 ANGGOTA_KEY_COLUMNS', `
    SELECT column_name, data_type
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'anggota'
      AND column_name IN ('user_id','status_keanggotaan','kategori_bantuan_id',
        'kategori_bantuan','nama_pemilik_rekening','status_kepesertaan',
        'urutan_keluarga','foto_anggota','kode_cabang')
    ORDER BY column_name
  `);

  // G17 — nik_kepemilikan tipe kolom relasi
  await q('G17 NIK_KEPEMILIKAN_COLUMNS', `
    SELECT column_name, data_type
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'nik_kepemilikan'
      AND column_name IN ('anggota_id','heir_anggota_id','source_anggota_id')
    ORDER BY column_name
  `);

  // G18 — typo dibuat_olez di laporan_periode
  await q('G18 LAPORAN_PERIODE_DIBUAT', `
    SELECT column_name FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'laporan_periode'
      AND column_name LIKE 'dibuat%'
  `);

  // G19 — Foreign key constraints
  await q('G19 FK_CONSTRAINTS', `
    SELECT conrelid::regclass::text AS table_name, conname,
           pg_get_constraintdef(oid) AS definition
    FROM pg_constraint
    WHERE contype = 'f' AND connamespace = 'public'::regnamespace
    ORDER BY conrelid::regclass::text, conname
  `);

  // G20 — Unique index parsial workflow (uq_*)
  await q('G20 UNIQUE_INDEXES', `
    SELECT tablename, indexname, indexdef FROM pg_indexes
    WHERE schemaname = 'public' AND indexname LIKE 'uq_%'
    ORDER BY tablename, indexname
  `);

  // G21 — Isi audit_table_config
  await q('G21 AUDIT_TABLE_CONFIG', `
    SELECT table_name, module, is_active FROM audit_table_config ORDER BY table_name
  `);

  // G22 — Konfigurasi dakem aktif
  await q('G22 DAKEM_CONFIG', `
    SELECT key, value FROM dana_kematian_config ORDER BY key
  `);

  // G23 — Probe anon REST (GET limit=1, READ-ONLY, tanpa menampilkan data)
  await probeAnon('anggota', 'id');
  await probeAnon('dana_kematian', 'id');
  await probeAnon('notifications', 'id');
  await probeAnon('chat_messages', 'id');
  await probeAnon('notification_routing', 'id');
  await probeAnon('master_cabang', 'id');
  await probeAnon('provinces', 'id');

  await prisma.$disconnect();
  console.log('\n✅ FASE 0 — Verifikasi READ-ONLY selesai. Tidak ada data yang diubah.');
}

main().catch((e) => {
  console.error('FATAL:', e);
  process.exit(1);
});
