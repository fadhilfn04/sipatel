import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildSanitizedDakemCreatePayload,
  DAKEM_VERIFICATION_FLAG_FIELDS,
  validateInitialDakemStatus,
} from './dakem-create-payload';

test('validateInitialDakemStatus: hanya mengizinkan draft, proses_pusat, atau default draft', () => {
  assert.deepEqual(validateInitialDakemStatus(undefined), { valid: true, status: 'draft' });
  assert.deepEqual(validateInitialDakemStatus(''), { valid: true, status: 'draft' });
  assert.deepEqual(validateInitialDakemStatus('draft'), { valid: true, status: 'draft' });
  assert.deepEqual(validateInitialDakemStatus('proses_pusat'), {
    valid: true,
    status: 'proses_pusat',
  });

  for (const forbidden of [
    'verified',
    'penyaluran',
    'terima_ahli_waris',
    'laporan',
    'selesai',
    'ditolak',
    'batal',
    'dilaporkan',
  ]) {
    const res = validateInitialDakemStatus(forbidden);
    assert.equal(res.valid, false, `Status '${forbidden}' seharusnya ditolak saat POST`);
  }
});

test('buildSanitizedDakemCreatePayload: membuang field di luar allowlist dan memaksa semua flag PP bernilai false', () => {
  const maliciousBody: Record<string, unknown> = {
    anggota_id: 'ang-123',
    nama_anggota: 'Budi Santoso',
    status_anggota: 'pegawai',
    status_mps: 'mps',
    tanggal_meninggal: '2026-01-10',
    cabang_asal_melapor: 'Cabang Spoof',
    besaran_dana_kematian: 2000000,
    nama_ahli_waris: 'Siti',
    status_ahli_waris: 'istri',
    file_surat_kematian: 'https://example.com/surat.pdf',
    keterangan: '',
    // Field berbahaya / spoofing yang wajib dibuang atau ditimpa:
    kode_cabang: 'KC-SPOOF',
    status_proses: 'selesai',
    is_validated_pp: true,
    is_approved: true,
    is_funds_transferred: true,
    is_delivered: true,
    is_reported: true,
    dokumen_surat_kematian_verified: true,
    dokumen_sk_pensiun_verified: true,
    dokumen_ktp_ahli_waris_verified: true,
    pusat_tanggal_validasi: '2026-01-12',
    pusat_tanggal_selesai: '2026-01-15',
    waktu_3: '2026-01-12T00:00:00Z',
    waktu_7: '2026-01-15T00:00:00Z',
    claim_status: 'tersedia',
    cabang_pemilik_kode: 'KC-LAIN',
    diklaim_oleh: 'attacker-id',
    rejection_reason: 'spoofed',
    deleted_at: '2026-01-01T00:00:00Z',
    id: 'forced-uuid',
  };

  const payload = buildSanitizedDakemCreatePayload(maliciousBody, {
    statusProses: 'draft',
    cabangPengaju: 'Bandung',
    kodeCabangPengaju: 'KC-BDG',
    actorUserId: 'user-pc-1',
    actorRole: 'cabang',
    actorNama: 'Staff Bandung',
    nowIso: '2026-02-01T10:00:00.000Z',
  });

  // Field sah tetap masuk & string kosong ternormalisasi ke null.
  assert.equal(payload.anggota_id, 'ang-123');
  assert.equal(payload.nama_anggota, 'Budi Santoso');
  assert.equal(payload.file_surat_kematian, 'https://example.com/surat.pdf');
  assert.equal(payload.keterangan, null);

  // Status & kepemilikan selalu dari server context.
  assert.equal(payload.status_proses, 'draft');
  assert.equal(payload.cabang_asal_melapor, 'Bandung');
  assert.equal(payload.claim_status, 'diklaim');
  assert.equal(payload.cabang_pemilik_kode, 'KC-BDG');
  assert.equal(payload.diklaim_oleh, 'user-pc-1');
  assert.equal(payload.waktu_0, '2026-02-01T10:00:00.000Z');
  assert.equal('waktu_2' in payload, false);

  // Semua flag verifikasi Pusat dipaksa false.
  for (const flag of DAKEM_VERIFICATION_FLAG_FIELDS) {
    assert.equal(payload[flag], false, `Flag ${flag} harus dipaksa false`);
  }

  // Field di luar allowlist dibuang sepenuhnya.
  for (const stripped of [
    'kode_cabang',
    'pusat_tanggal_validasi',
    'pusat_tanggal_selesai',
    'waktu_3',
    'waktu_7',
    'rejection_reason',
    'deleted_at',
    'id',
  ]) {
    assert.equal(stripped in payload, false, `Field ${stripped} harus dibuang`);
  }
});

test('buildSanitizedDakemCreatePayload: mengisi waktu_2 saat langsung submit proses_pusat', () => {
  const payload = buildSanitizedDakemCreatePayload(
    {
      nama_anggota: 'Budi',
      status_anggota: 'pegawai',
      status_mps: 'mps',
      cabang_asal_melapor: 'Bandung',
    },
    {
      statusProses: 'proses_pusat',
      cabangPengaju: 'Bandung',
      kodeCabangPengaju: 'KC-BDG',
      actorUserId: 'user-pc-1',
      actorRole: 'cabang',
      actorNama: 'Staff Bandung',
      nowIso: '2026-02-01T10:00:00.000Z',
    },
  );

  assert.equal(payload.status_proses, 'proses_pusat');
  assert.equal(payload.waktu_2, '2026-02-01T10:00:00.000Z');
});

test('buildSanitizedDakemCreatePayload: draft parsial menormalisasi 4 kolom F-STG-2 kosong menjadi null', () => {
  const payload = buildSanitizedDakemCreatePayload(
    {
      nama_anggota: 'Andi',
      status_anggota: 'pegawai',
      status_mps: 'non_mps',
      cabang_asal_melapor: 'Bandung',
      tanggal_meninggal: '',
      besaran_dana_kematian: '',
      nama_ahli_waris: '',
      status_ahli_waris: '',
    },
    {
      statusProses: 'draft',
      cabangPengaju: 'Bandung',
      kodeCabangPengaju: 'KC-BDG',
      actorUserId: 'user-pc-1',
      actorRole: 'cabang',
      actorNama: 'Staff Bandung',
      nowIso: '2026-02-01T10:00:00.000Z',
    },
  );

  assert.equal(payload.tanggal_meninggal, null);
  assert.equal(payload.besaran_dana_kematian, null);
  assert.equal(payload.nama_ahli_waris, null);
  assert.equal(payload.status_ahli_waris, null);
});
