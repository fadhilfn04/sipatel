/**
 * STAGING — API smoke test S1–S12 (subset otomatis). Jalankan saat `npm run staging:dev` aktif.
 * Usage: node scripts/staging/smoke-api.mjs [baseUrl]
 */
const BASE = process.argv[2] || process.env.SMOKE_BASE_URL || 'http://127.0.0.1:3211';
const PASSWORD = 'Staging2026!';
const results = [];
const pass = (id, note) => results.push({ id, status: 'PASS', note });
const fail = (id, note) => results.push({ id, status: 'FAIL', note });
const skip = (id, note) => results.push({ id, status: 'SKIP', note });

function cookieJar() {
  const jar = new Map();
  return {
    header: () => [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; '),
    absorb: (res) => {
      for (const c of res.headers.getSetCookie?.() || []) {
        const [pair] = c.split(';');
        const [k, ...rest] = pair.split('=');
        jar.set(k.trim(), rest.join('=').trim());
      }
    },
  };
}

async function login(email) {
  const jar = cookieJar();
  const csrfRes = await fetch(`${BASE}/api/auth/csrf`);
  jar.absorb(csrfRes);
  const { csrfToken } = await csrfRes.json();
  const body = new URLSearchParams({
    csrfToken, email, password: PASSWORD, callbackUrl: `${BASE}/`, json: 'true',
  });
  const res = await fetch(`${BASE}/api/auth/callback/credentials`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', cookie: jar.header() },
    body,
    redirect: 'manual',
  });
  jar.absorb(res);
  const sessionRes = await fetch(`${BASE}/api/auth/session`, { headers: { cookie: jar.header() } });
  const session = await sessionRes.json().catch(() => null);
  return { jar, session, ok: !!session?.user?.email };
}

async function get(path, jar) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { cookie: jar.header() },
    redirect: 'manual',
  });
  let json = null;
  try { json = await res.json(); } catch { /* non-json */ }
  return { status: res.status, json };
}

async function put(path, jar, payload) {
  const res = await fetch(`${BASE}${path}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', cookie: jar.header() },
    body: JSON.stringify(payload),
    redirect: 'manual',
  });
  let json = null;
  try { json = await res.json(); } catch { /* non-json */ }
  return { status: res.status, json };
}

async function main() {
  try {
    const h = await fetch(`${BASE}/api/health`, { redirect: 'manual' });
    if (h.status >= 500) throw new Error(`health ${h.status}`);
  } catch (e) {
    console.error(`❌ Server tidak dapat dijangkau di ${BASE}: ${e.message}`);
    process.exit(1);
  }
  console.log(`🔎 SMOKE TEST terhadap ${BASE}\n`);

  // S1: login admin + dashboard
  const admin = await login('admin@staging.sipatel.test');
  if (!admin.ok) fail('S1', 'Login admin gagal');
  else {
    const dash = await get('/api/dashboard/overview?period=7d', admin.jar);
    const total = dash.json?.summary?.keanggotaan?.totalAnggota;
    if (dash.status === 200 && typeof total === 'number' && total >= 12) pass('S1', `dashboard 200, totalAnggota=${total}`);
    else fail('S1', `status=${dash.status}, totalAnggota=${total}`);
  }

  // S10: anon tanpa session
  const anonRes = await fetch(`${BASE}/api/anggota`, { redirect: 'manual' });
  if ([307, 401, 403].includes(anonRes.status)) pass('S10', `anon /api/anggota → ${anonRes.status}`);
  else fail('S10', `anon /api/anggota → ${anonRes.status} (harus 401/403)`);

  // S3: akses terautentikasi (scope berbasis anggota.user_id tidak dapat diuji:
  // FK anggota.user_id → auth.users memblokir ID Prisma — temuan F-STG-1).
  const pc = await login('pc_staff@staging.sipatel.test');
  if (!pc.ok) fail('S3', 'Login pc_staff gagal');
  else {
    const list = await get('/api/anggota?limit=50', pc.jar);
    const rows = list.json?.data || [];
    if (list.status === 200 && rows.length > 0) {
      pass('S3', `akses terautentikasi OK (${rows.length} baris) — scope user_id tidak teruji (F-STG-1)`);
    } else {
      fail('S3', `status=${list.status}, rows=${rows.length}`);
    }
  }

  // S4: pendaftar (0 permission) → 403
  const pendaftar = await login('pendaftar@staging.sipatel.test');
  if (!pendaftar.ok) fail('S4', 'Login pendaftar gagal');
  else {
    const r = await get('/api/anggota', pendaftar.jar);
    if (r.status === 403) pass('S4', 'pendaftar ditolak modul (403)');
    else fail('S4', `pendaftar /api/anggota → ${r.status} (harus 403)`);
  }

  // S12: notifikasi
  if (admin.ok) {
    const n = await get('/api/notifications?limit=5', admin.jar);
    if (n.status === 200) pass('S12', `notifikasi 200 (items=${(n.json?.data || []).length})`);
    else fail('S12', `notifikasi ${n.status}`);
  }


  // S11: gate entry kematian (klaim draft tanpa entry → 409)
  if (pc.ok) {
    const list = await get('/api/dana-kematian?limit=50', pc.jar);
    const target =
      (list.json?.data || []).find((d) => d.status_proses === 'laporan') ||
      (list.json?.data || []).find((d) => d.status_proses === 'draft');
    if (!target) skip('S11', 'klaim target (laporan/draft) tidak ditemukan');
    else {
      const r = await put(`/api/dana-kematian/${target.id}`, pc.jar, { status_proses: 'selesai' });
      if (r.status === 409 && r.json?.code === 'ENTRY_KEMATIAN_REQUIRED') pass('S11', '409 ENTRY_KEMATIAN_REQUIRED');
      else fail('S11', `status=${r.status}, code=${r.json?.code}`);
    }
  }

  // S2 (parsial): PC membuat pengajuan draft
  if (pc.ok) {
    const res = await fetch(`${BASE}/api/dana-kematian`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', cookie: pc.jar.header() },
      body: JSON.stringify({
        nama_anggota: 'Smoke Dakem',
        status_anggota: 'pegawai',
        status_mps: 'non_mps',
        tanggal_meninggal: '2026-03-01',
        besaran_dana_kematian: 1500000,
        nama_ahli_waris: 'Ahli Waris Smoke',
        status_ahli_waris: 'istri',
        cabang_asal_melapor: 'JAKARTA TIMUR',
        status_proses: 'draft',
      }),
    });
    if (res.status === 201) pass('S2-partial', 'PC membuat pengajuan draft (201)');
    else {
      const j = await res.json().catch(() => null);
      fail('S2-partial', `status=${res.status} ${j?.error || ''}`);
    }
  }

  // S7 + 039b: import batch admin → batch_operation_log
  if (admin.ok) {
    const res = await fetch(`${BASE}/api/anggota/batch-import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', cookie: admin.jar.header() },
      body: JSON.stringify({
        records: [{ nik: 'TESTIMP0001', nama_anggota: 'Import Smoke', nama_cabang: 'BANDUNG' }],
      }),
    });
    const j = await res.json().catch(() => null);
    if (res.status === 200 && (j?.successCount ?? 0) >= 1) pass('S7', `import OK success=${j.successCount}`);
    else fail('S7', `status=${res.status} ${j?.message || ''}`);
  }

  // S8/S9 (parsial): /api/files — session & permission
  const anonFiles = await fetch(`${BASE}/api/files?bucket=dana-kematian&path=sk-pensiun/x.pdf`, {
    redirect: 'manual',
  });
  if ([307, 401, 403].includes(anonFiles.status)) pass('S8-partial', '/api/files tanpa session → 401');
  else fail('S8-partial', `/api/files anon → ${anonFiles.status}`);
  if (pendaftar.ok) {
    const r = await fetch(`${BASE}/api/files?bucket=dana-kematian&path=sk-pensiun/x.pdf`, {
      headers: { cookie: pendaftar.jar.header() },
    });
    if (r.status === 403) pass('S9-partial', 'pendaftar tanpa kapabilitas dakem → 403');
    else fail('S9-partial', `pendaftar /api/files → ${r.status} (harus 403)`);
  }

  skip('S5', 'Google OAuth — butuh interaksi browser + Google project staging');
  skip('S6', 'Aktivasi role via UI admin — verifikasi manual');

  console.log('\n══════════════ HASIL SMOKE TEST ══════════════');
  for (const r of results) {
    console.log(
      `${r.status === 'PASS' ? '✅' : r.status === 'FAIL' ? '❌' : '⏭️ '} ${r.id.padEnd(12)} ${r.status.padEnd(5)} ${r.note}`,
    );
  }
  const fails = results.filter((r) => r.status === 'FAIL').length;
  console.log('══════════════════════════════════════════════');
  console.log(fails === 0 ? '✅ SEMUA SKENARIO YANG DIUJI PASS' : `❌ ${fails} skenario FAIL`);
  process.exit(fails === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error('FATAL:', e);
  process.exit(1);
});
