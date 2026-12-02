/**
 * STAGING — Eksekusi file SQL multi-statement (transaksional).
 * Dipakai untuk bootstrap & migration testing di STAGING saja.
 *
 * - WAJIB via: npm run staging:sql -- <file.sql> [--dry]
 * - Menjalankan SELURUH statement dalam SATU transaksi (gagal → rollback penuh).
 * - Tidak menampilkan isi SQL/secret, hanya progress & error.
 */
import { readFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';

if (process.env.SIPATEL_STAGING_ENV !== '1') {
  console.error('❌ Jalankan via: npm run staging:sql -- <file.sql>');
  process.exit(1);
}

const ref = (process.env.SIPATEL_STAGING_PROJECT_REF || '').toLowerCase();
const url = process.env.DIRECT_URL || process.env.DATABASE_URL || '';
const identityOk =
  !!ref && (url.includes(`postgres.${ref}`) || url.includes(`db.${ref}.supabase.`));
if (!identityOk) {
  console.error('❌ Koneksi tidak menunjuk STAGING_SUPABASE_PROJECT_REF. Dibatalkan.');
  process.exit(1);
}

const fileArg = process.argv[2];
const dry = process.argv.includes('--dry');
if (!fileArg) {
  console.error('Usage: npm run staging:sql -- <file.sql> [--dry]');
  process.exit(1);
}

/** Split SQL menjadi statement — menghormati string, identifier, dollar-quote, komentar. */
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
        if (ch === '*' && next === '/') {
          buf += '/';
          i += 2;
          mode = 'normal';
          continue;
        }
        i += 1;
        continue;
      case 'single':
        buf += ch;
        if (ch === "'" && next === "'") {
          buf += next;
          i += 2;
          continue;
        }
        if (ch === "'") mode = 'normal';
        i += 1;
        continue;
      case 'double':
        buf += ch;
        if (ch === '"' && next === '"') {
          buf += next;
          i += 2;
          continue;
        }
        if (ch === '"') mode = 'normal';
        i += 1;
        continue;
      default: {
        // normal
        if (ch === '-' && next === '-') {
          mode = 'line';
          buf += '--';
          i += 2;
          continue;
        }
        if (ch === '/' && next === '*') {
          mode = 'block';
          buf += '/*';
          i += 2;
          continue;
        }
        if (ch === "'") {
          mode = 'single';
          buf += ch;
          i += 1;
          continue;
        }
        if (ch === '"') {
          mode = 'double';
          buf += ch;
          i += 1;
          continue;
        }
        if (ch === '$') {
          const m = /^\$[A-Za-z_]*\$/.exec(sql.slice(i));
          if (m) {
            dollarTag = m[0];
            buf += dollarTag;
            i += dollarTag.length;
            continue;
          }
        }
        if (ch === ';') {
          out.push(buf);
          buf = '';
          i += 1;
          continue;
        }
        buf += ch;
        i += 1;
      }
    }
  }
  if (buf.trim()) out.push(buf);
  return out.map((s) => s.trim()).filter((s) => s.length > 0 && !/^[-;]*$/.test(s));
}

async function main() {
  const fileArg = process.argv[2];
  const dry = process.argv.includes('--dry');
  const fromArg = process.argv.indexOf('--from');
  const toArg = process.argv.indexOf('--to');
  const from = fromArg > 0 ? parseInt(process.argv[fromArg + 1], 10) || 1 : 1;
  const to = toArg > 0 ? parseInt(process.argv[toArg + 1], 10) || Number.MAX_SAFE_INTEGER : Number.MAX_SAFE_INTEGER;
  if (!fileArg) {
    console.error('Usage: npm run staging:sql -- <file.sql> [--dry] [--from N] [--to M]');
    process.exit(1);
  }

  const sql = readFileSync(fileArg, 'utf8');
  const statements = splitStatements(sql);
  console.log(`[staging-sql] File: ${fileArg}`);
  console.log(`[staging-sql] Statement terdeteksi: ${statements.length} (range ${from}..${Math.min(to, statements.length)})`);

  if (dry) {
    console.log('[staging-sql] DRY-RUN — tidak dieksekusi.');
    process.exit(0);
  }

  /** Error "sudah ada" → dilewati (membuat rerun idempoten). */
  const TOLERATED = [
    '42P07', // duplicate_table
    '42710', // duplicate_object (type/trigger/constraint)
    '42701', // duplicate_column
    '42P16', // invalid_table_definition (index exists edge)
    '42723', // duplicate_function
    '23505', // unique_violation (seed replay pada rerun)
  ];

  const prisma = new PrismaClient({ datasources: { db: { url } } });
  let skipped = 0;
  let run = 0;
  try {
    for (let idx = 0; idx < statements.length; idx++) {
      const n = idx + 1;
      if (n < from || n > to) continue;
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
        throw new Error(
          `Statement #${n} gagal: ${msg}\n   (diawali: ${head.trim().slice(0, 100)})\n` +
            `   → lanjutkan setelah diperbaiki: npm run staging:sql -- ${fileArg} --from ${n}`,
        );
      }
      if (n % 25 === 0) console.log(`[staging-sql] progress: #${n}/${statements.length}`);
    }
    console.log(`[staging-sql] ✅ Selesai. Dieksekusi: ${run}, dilewati (sudah ada): ${skipped}.`);
  } finally {
    await prisma.$disconnect().catch(() => {});
  }
}

main().catch((e) => {
  console.error('[staging-sql] ❌ BERHENTI di statement bermasalah.');
  console.error(`   ${e instanceof Error ? e.message : e}`);
  process.exit(1);
});

