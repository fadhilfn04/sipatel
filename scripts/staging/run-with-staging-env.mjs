#!/usr/bin/env node
/**
 * STAGING ENV RUNNER & SAFETY GUARD — satu-satunya pintu masuk operasi staging.
 * - HANYA membaca `.env.staging.local` (tidak pernah `.env` production).
 * - Tidak pernah menampilkan credentials/secret di log.
 * - Menolak eksekusi bila identitas project tidak terverifikasi / menunjuk production.
 *
 * Usage:
 *   node scripts/staging/run-with-staging-env.mjs                         # verify saja
 *   node scripts/staging/run-with-staging-env.mjs -- <command> [args...]  # run command
 *   node scripts/staging/run-with-staging-env.mjs --require-empty-db -- npx prisma db push
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const ENV_OVERRIDE = process.env.SIPATEL_STAGING_ENV_FILE;
const STAGING_ENV_FILE = ENV_OVERRIDE
  ? path.isAbsolute(ENV_OVERRIDE)
    ? ENV_OVERRIDE
    : path.join(ROOT, ENV_OVERRIDE)
  : path.join(ROOT, '.env.staging.local');
const PRODUCTION_ENV_FILE = path.join(ROOT, '.env');

/** Ref yang DILARANG (production & demo — audit Fase 0). */
const HARDCODED_FORBIDDEN_REFS = [
  'waqkapbcrassolyunykl', // production SIPATEL
  'uxaispxvqujpswfyupdk', // KeenThemes demo
];

const REQUIRED_KEYS = [
  'DATABASE_URL',
  'DIRECT_URL',
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'NEXTAUTH_SECRET',
  'STAGING_SUPABASE_PROJECT_REF',
];

const log = (m) => console.log(`[staging-runner] ${m}`);
function fail(m) {
  console.error(`[staging-runner] ❌ ${m}`);
  process.exit(1);
}

function parseEnvFile(filePath) {
  const out = {};
  const raw = readFileSync(filePath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq === -1) continue;
    const key = t.slice(0, eq).trim();
    let value = t.slice(eq + 1).trim();
    // Buang komentar inline ` # ...` (mis. marker "⬅️ ISI") dari value.
    const hashIdx = value.indexOf(' #');
    if (hashIdx >= 0) value = value.slice(0, hashIdx).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

function extractRefs(value) {
  const refs = new Set();
  if (!value) return refs;
  for (const m of value.match(/postgres\.([a-z0-9]{16,24})/gi) || []) {
    refs.add(m.replace(/^postgres\./i, '').toLowerCase());
  }
  for (const m of value.match(/https?:\/\/([a-z0-9]{16,24})\.supabase\./gi) || []) {
    refs.add(m.replace(/^https?:\/\//i, '').replace(/\.supabase\.$/i, '').toLowerCase());
  }
  return refs;
}

function main() {
  const argv = process.argv.slice(2);
  const requireEmptyDb = argv.includes('--require-empty-db');
  const dd = argv.indexOf('--');
  const command = dd >= 0 ? argv.slice(dd + 1) : [];

  log('🔒 SIPATEL STAGING RUNNER + SAFETY GUARD');
  log(`Env file  : ${path.relative(ROOT, STAGING_ENV_FILE)}`);

  if (!existsSync(STAGING_ENV_FILE)) {
    fail(
      `${path.relative(ROOT, STAGING_ENV_FILE)} TIDAK ADA.\n` +
        '   cp .env.staging.local.example .env.staging.local lalu isi nilai staging.',
    );
  }

  const stagingEnv = parseEnvFile(STAGING_ENV_FILE);

  const missing = REQUIRED_KEYS.filter((k) => {
    const v = stagingEnv[k];
    return !v || v.trim() === '' || v.includes('<') || v.includes('PLACEHOLDER');
  });
  if (missing.length) {
    fail(`Variabel staging belum diisi: ${missing.join(', ')}.`);
  }

  const ref = stagingEnv.STAGING_SUPABASE_PROJECT_REF.trim().toLowerCase();
  if (!/^[a-z0-9]{16,24}$/.test(ref)) {
    fail('STAGING_SUPABASE_PROJECT_REF tidak valid (16-24 huruf/angka lowercase).');
  }

  // Validasi format key: token URL-safe (JWT) — cegah komentar/karakter asing.
  const keyPattern = /^[A-Za-z0-9._-]+$/;
  for (const k of ['NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY']) {
    const v = stagingEnv[k];
    if (!keyPattern.test(v)) {
      fail(
        `${k} mengandung karakter tidak valid (spasi/emoji/komentar). ` +
          'Tempel hanya nilai key tanpa komentar.',
      );
    }
  }

  const dbUrl = stagingEnv.DATABASE_URL;
  const directUrl = stagingEnv.DIRECT_URL;
  const supabaseUrl = stagingEnv.NEXT_PUBLIC_SUPABASE_URL;

  const checks = [
    // DATABASE_URL: pooler (`postgres.<ref>`) ATAU direct (`db.<ref>.supabase.`)
    ['DATABASE_URL', dbUrl.includes(`postgres.${ref}`) || dbUrl.includes(`db.${ref}.supabase.`)],
    // DIRECT_URL: direct (`postgres@db.<ref>.supabase.co`) ATAU session pooler (`postgres.<ref>@…`)
    ['DIRECT_URL', directUrl.includes(`postgres.${ref}`) || directUrl.includes(`db.${ref}.supabase.`)],
    ['NEXT_PUBLIC_SUPABASE_URL', supabaseUrl.includes(`https://${ref}.supabase.`)],
  ];
  const bad = checks.filter(([, ok]) => !ok).map(([n]) => n);
  if (bad.length) {
    fail(
      `Identitas project TIDAK terverifikasi — ${bad.join(', ')} tidak menunjuk ref "${ref}".\n` +
        '   Ketiga koneksi wajib memakai project staging yang sama.',
    );
  }


  const forbidden = new Set(HARDCODED_FORBIDDEN_REFS);
  if (existsSync(PRODUCTION_ENV_FILE)) {
    try {
      const prodEnv = parseEnvFile(PRODUCTION_ENV_FILE);
      for (const v of [prodEnv.DATABASE_URL, prodEnv.DIRECT_URL, prodEnv.NEXT_PUBLIC_SUPABASE_URL]) {
        for (const r of extractRefs(v || '')) forbidden.add(r);
      }
    } catch {
      /* hardcoded list tetap berlaku */
    }
  }

  const usedRefs = new Set();
  for (const v of [dbUrl, directUrl, supabaseUrl]) {
    for (const r of extractRefs(v || '')) usedRefs.add(r);
  }
  const hits = [...usedRefs].filter((r) => forbidden.has(r));
  if (hits.length) {
    fail(
      `Koneksi menunjuk project TERLARANG (production/demo): ${hits.join(', ')}.\n` +
        '   Staging tidak boleh memakai credentials production. Dibatalkan.',
    );
  }
  if (usedRefs.size !== 1) {
    fail(
      `Koneksi tidak konsisten (ref berbeda: ${[...usedRefs].join(', ')}).\n` +
        '   Ketiga koneksi wajib satu project.',
    );
  }

  const dbHost = dbUrl.split('@')[1]?.split('/')[0] || '(unknown)';
  log(`Project ref: ${ref}  ✔ bukan production`);
  log(`DB host    : ${dbHost}`);
  log(`Supabase   : ${supabaseUrl.replace(/^https?:\/\//, '')}`);
  log(
    `Secrets    : anon=${stagingEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY ? 'ada' : 'kosong'}, ` +
      `service=${stagingEnv.SUPABASE_SERVICE_ROLE_KEY ? 'ada' : 'kosong'}, ` +
      `nextauth=${stagingEnv.NEXTAUTH_SECRET ? 'ada' : 'kosong'}`,
  );

  // Env child: staging MENIMPA nilai shell; tidak pernah membaca .env production.
  const childEnv = {
    ...process.env,
    ...stagingEnv,
    SIPATEL_STAGING_ENV: '1',
    SIPATEL_STAGING_PROJECT_REF: ref,
  };

  if (requireEmptyDb) {
    log('→ Memeriksa database staging KOSONG sebelum operasi...');
    const check = spawnSync(
      process.platform === 'win32' ? 'npx.cmd' : 'npx',
      ['tsx', 'scripts/staging/check-empty-db.ts'],
      { stdio: 'inherit', env: childEnv },
    );
    if (check.status !== 0) {
      fail('Database staging TIDAK kosong / gagal diverifikasi. Operasi dibatalkan.');
    }
  }

  if (command.length === 0) {
    log('✅ Verifikasi selesai (mode verify-only).');
    process.exit(0);
  }

  log(`→ Menjalankan: ${command.join(' ')}`);
  const child = spawnSync(command[0], command.slice(1), { stdio: 'inherit', env: childEnv });
  process.exit(child.status === null ? 1 : child.status);
}

main();
