/**
 * FASE 0 — Probe kolom via REST (read-only). Membuktikan PostgREST
 * mengenal/tidak mengenal kolom tertentu tanpa melakukan write.
 * Usage: npx tsx scripts/verify-phase0-column-probe.ts
 */
import 'dotenv/config';

async function probeColumn(table: string, column: string) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
  if (!base || !key) {
    console.log(`PROBE ${table}.${column}: SKIPPED (env missing)`);
    return;
  }
  const res = await fetch(
    `${base}/rest/v1/${table}?select=${column}&limit=1`,
    { headers: { apikey: key, Authorization: `Bearer ${key}` } },
  );
  const body: unknown = await res.json();
  const obj = body as Record<string, unknown>;
  const msg = Array.isArray(body)
    ? `OK — kolom dikenal (rows=${body.length})`
    : `${obj.code ?? ''} ${String(obj.message ?? '')}`.trim();
  console.log(`PROBE ${table}.${column}: HTTP ${res.status} — ${msg}`);
}

async function main() {
  await probeColumn('dana_kematian', 'kode_cabang');      // diduga tidak ada (m.019 tidak jalan)
  await probeColumn('dana_kematian', 'susunan_keluarga'); // kontrol: kolom untracked tapi ada
  await probeColumn('dana_kematian', 'posisi_proses');    // kontrol: kolom untracked
  await probeColumn('dana_kematian', 'claim_status');     // kontrol: kolom ter-track (m.027)
}

main().catch((e) => {
  console.error('FATAL:', e);
  process.exit(1);
});
