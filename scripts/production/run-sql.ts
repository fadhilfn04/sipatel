/**
 * PRODUCTION — Migration runner (execute + verify).
 * Membaca `.env` (PRODUCTION) via dotenv/config.
 * Menjalankan migration SQL file per-statement (autocommit, tolerant-rerun).
 *
 * Usage: npx tsx scripts/production/run-sql.ts <file.sql> [--dry]
 */
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';

const PROD_REF = 'waqkapbcrassolyunykl'; // dari Fase 0

const fileArg = process.argv[2];
const dry = process.argv.includes('--dry');
if (!fileArg) {
  console.error('Usage: npx tsx scripts/production/run-sql.ts <file.sql> [--dry]');
  process.exit(1);
}

const dbUrl = process.env.DIRECT_URL || process.env.DATABASE_URL || '';
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';

// Verifikasi: koneksi menunjuk ke production yang benar.
if (!dbUrl.includes(`postgres.${PROD_REF}`) && !dbUrl.includes(`db.${PROD_REF}.supabase.`)) {
  console.error(`❌ Koneksi tidak menunjuk ke production (${PROD_REF}). Dibatalkan.`);
  process.exit(1);
}
if (!supabaseUrl.includes(`${PROD_REF}.supabase.`)) {
  console.error(`❌ Supabase URL tidak menunjuk ke production. Dibatalkan.`);
  process.exit(1);
}

function splitStatements(sql: string): string[] {
  const out: string[] = [];
  let buf = '';
  let i = 0;
  const n = sql.length;
  let mode: 'normal' | 'single' | 'double' | 'line' | 'block' = 'normal';
  let dollarTag: string | null = null;

  while (i < n) {
    const ch = sql[i];
    const next = sql[i + 1];
    if (dollarTag) {
      if (sql.startsWith(dollarTag, i)) {
        buf += dollarTag;
        i += dollarTag.length;
        dollarTag = null;
        continue;
      }
      buf += ch;
      i += 1;
      continue;
    }
    switch (mode) {
      case 'line':
        buf += ch;
        if (ch === '\n') mode = 'normal';
        i += 1;
        continue;
      case 'block':
        buf += ch;
        if (ch === '*' && next === '/') { buf += '/'; i += 2; mode = 'normal'; continue; }
        i += 1;
        continue;
      case 'single':
        buf += ch;
        if (ch === "'" && next === "'") { buf += next; i += 2; continue; }
        if (ch === "'") mode = 'normal';
        i += 1;
        continue;
      case 'double':
        buf += ch;
        if (ch === '"' && next === '"') { buf += next; i += 2; continue; }
        if (ch === '"') mode = 'normal';
        i += 1;
        continue;
      default: {
        if (ch === '-' && next === '-') { mode = 'line'; buf += '--'; i += 2; continue; }
        if (ch === '/' && next === '*') { mode = 'block'; buf += '/*'; i += 2; continue; }
        if (ch === "'") { mode = 'single'; buf += ch; i += 1; continue; }
        if (ch === '"') { mode = 'double'; buf += ch; i += 1; continue; }
        if (ch === '$') {
          const m = /^\$[A-Za-z_]*\$/.exec(sql.slice(i));
          if (m) { dollarTag = m[0]; buf += dollarTag; i += dollarTag.length; continue; }
        }
        if (ch === ';') { out.push(buf); buf = ''; i += 1; continue; }
        buf += ch;
        i += 1;
      }
    }
  }
  if (buf.trim()) out.push(buf);
  return out.map((s) => s.trim()).filter((s) => s.length > 0 && !/^[-;]*$/.test(s));
}

const TOLERATED = ['42P07', '42710', '42701', '42P16', '42723', '23505'];

async function main() {
  const sql = readFileSync(fileArg, 'utf8');
  const statements = splitStatements(sql);
  console.log(`[prod-sql] File: ${fileArg}`);
  console.log(`[prod-sql] Project: ${PROD_REF}  ✔ production`);
  console.log(`[prod-sql] Statements: ${statements.length}`);
  if (dry) {
    console.log('[prod-sql] DRY-RUN — tidak dieksekusi.');
    process.exit(0);
  }

  const prisma = new PrismaClient({ datasources: { db: { url: dbUrl } } });
  let run = 0;
  let skipped = 0;
  try {
    for (let idx = 0; idx < statements.length; idx++) {
      const n = idx + 1;
      const stmt = statements[idx];
      try {
        await prisma.$executeRawUnsafe(stmt);
        run += 1;
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        const codeMatch = /Code: `([0-9A-Z]{5})`/.exec(msg);
        const code = codeMatch?.[1];
        if (code && TOLERATED.includes(code)) {
          skipped += 1;
          continue;
        }
        const head = stmt.split('\n').find((l) => l.trim() && !l.trim().startsWith('--')) || '';
        throw new Error(`Statement #${n} gagal: ${msg}\n   (diawali: ${head.trim().slice(0, 100)})`);
      }
      if (n % 25 === 0) console.log(`[prod-sql] progress: #${n}/${statements.length}`);
    }
    console.log(`[prod-sql] ✅ Selesai. Dieksekusi: ${run}, dilewati: ${skipped}.`);
  } finally {
    await prisma.$disconnect().catch(() => {});
  }
}

main().catch((e) => {
  console.error('[prod-sql] ❌ BERHENTI.');
  console.error(`   ${e instanceof Error ? e.message : e}`);
  process.exit(1);
});
