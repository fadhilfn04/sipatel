import assert from 'node:assert/strict';
import test from 'node:test';
import { PERMISSIONS } from '@/lib/rbac';
import {
  evaluateAnggotaFileDeletion,
  evaluateDakemFileDeletion,
  extractAndValidateStoragePath,
  getRequiredUploadPermissions,
} from './upload-guard';

test('getRequiredUploadPermissions: selaras per bucket dan folder laporan-periode', () => {
  const dakemPerms = getRequiredUploadPermissions('dana-kematian', 'sk-pensiun');
  assert.ok(dakemPerms.includes(PERMISSIONS.DAKEM_MANAGE_PC));
  assert.ok(dakemPerms.includes(PERMISSIONS.DAKEM_VERIFY_PP));
  assert.ok(!dakemPerms.includes(PERMISSIONS.MANAGE_LAPORAN));

  const laporanPerms = getRequiredUploadPermissions('dana-kematian', 'laporan-periode');
  assert.ok(laporanPerms.includes(PERMISSIONS.MANAGE_LAPORAN));

  const anggotaPerms = getRequiredUploadPermissions('anggota', 'e-ktp');
  assert.ok(anggotaPerms.includes(PERMISSIONS.MANAGE_KEANGGOTAAN));
  assert.ok(anggotaPerms.includes(PERMISSIONS.MANAGE_KEMATIAN_ANGGOTA));
});

test('extractAndValidateStoragePath: menerima URL publik Supabase & /api/files yang valid', () => {
  const fromPublic = extractAndValidateStoragePath(
    'https://abc.supabase.co/storage/v1/object/public/dana-kematian/sk-pensiun/170000-abc-doc.pdf',
    'dana-kematian',
  );
  assert.equal(fromPublic.valid, true);
  if (fromPublic.valid) {
    assert.equal(fromPublic.folder, 'sk-pensiun');
    assert.equal(fromPublic.path, 'sk-pensiun/170000-abc-doc.pdf');
  }

  const fromApiFiles = extractAndValidateStoragePath(
    '/api/files?bucket=anggota&path=e-ktp/170000-xyz-ktp.png',
    'anggota',
  );
  assert.equal(fromApiFiles.valid, true);
  if (fromApiFiles.valid) {
    assert.equal(fromApiFiles.folder, 'e-ktp');
    assert.equal(fromApiFiles.path, 'e-ktp/170000-xyz-ktp.png');
  }
});

test('extractAndValidateStoragePath: menolak path traversal, bucket mismatch, folder ilegal, dan karakter injeksi', () => {
  assert.equal(
    extractAndValidateStoragePath(
      'https://abc.supabase.co/storage/v1/object/public/dana-kematian/sk-pensiun/../../secret.pdf',
      'dana-kematian',
    ).valid,
    false,
  );
  assert.equal(
    extractAndValidateStoragePath(
      '/api/files?bucket=anggota&path=e-ktp/file.pdf',
      'dana-kematian',
    ).valid,
    false,
  );
  assert.equal(
    extractAndValidateStoragePath(
      'https://abc.supabase.co/storage/v1/object/public/dana-kematian/folder-ilegal/file.pdf',
      'dana-kematian',
    ).valid,
    false,
  );
  assert.equal(
    extractAndValidateStoragePath(
      'sk-pensiun/evil",id.neq.0.pdf',
      'dana-kematian',
    ).valid,
    false,
  );
});

test('evaluateDakemFileDeletion: menolak hapus dokumen untuk status proses_pusat dan terminal (selesai/ditolak/batal)', () => {
  for (const status of ['proses_pusat', 'selesai', 'ditolak', 'batal']) {
    const decisionPC = evaluateDakemFileDeletion(
      { status_proses: status, claim_status: 'diklaim', cabang_pemilik_kode: 'KC-01' },
      { userId: 'u-pc', isPusat: false, kodeCabang: 'KC-01', namaCabang: 'Bandung' },
    );
    assert.equal(decisionPC.allowed, false);
    assert.equal(decisionPC.code, 'CLAIM_LOCKED');

    const decisionPP = evaluateDakemFileDeletion(
      { status_proses: status, claim_status: 'diklaim', cabang_pemilik_kode: 'KC-01' },
      { userId: 'u-pp', isPusat: true, kodeCabang: null, namaCabang: null },
    );
    assert.equal(decisionPP.allowed, false);
    assert.equal(decisionPP.code, 'CLAIM_LOCKED');
  }
});

test('evaluateDakemFileDeletion: menolak cabang menghapus dokumen milik cabang lain (IDOR)', () => {
  const decision = evaluateDakemFileDeletion(
    {
      status_proses: 'draft',
      claim_status: 'diklaim',
      cabang_pemilik_kode: 'KC-BANDUNG',
      cabang_asal_melapor: 'Bandung',
    },
    { userId: 'u-jkt', isPusat: false, kodeCabang: 'KC-JAKARTA', namaCabang: 'Jakarta' },
  );
  assert.equal(decision.allowed, false);
  assert.equal(decision.code, 'CROSS_BRANCH_FORBIDDEN');
});

test('evaluateDakemFileDeletion: mengizinkan cabang menghapus dokumen pada draft/koreksi miliknya sendiri', () => {
  const draftOk = evaluateDakemFileDeletion(
    {
      status_proses: 'draft',
      claim_status: 'diklaim',
      cabang_pemilik_kode: 'KC-BANDUNG',
      cabang_asal_melapor: 'Bandung',
    },
    { userId: 'u-bdg', isPusat: false, kodeCabang: 'KC-BANDUNG', namaCabang: 'Bandung' },
  );
  assert.equal(draftOk.allowed, true);

  const koreksiOk = evaluateDakemFileDeletion(
    {
      status_proses: 'pending_dokumen',
      claim_status: 'diklaim',
      cabang_pemilik_kode: 'KC-BANDUNG',
    },
    { userId: 'u-bdg', isPusat: false, kodeCabang: 'KC-BANDUNG', namaCabang: 'Bandung' },
  );
  assert.equal(koreksiOk.allowed, true);
});

test('evaluateAnggotaFileDeletion: menolak lintas cabang & status workflow terminal', () => {
  const crossBranch = evaluateAnggotaFileDeletion(
    { kode_cabang: 'KC-01', nama_cabang: 'Bandung', workflow_status: 'menunggu' },
    { isAdminOrPusat: false, kodeCabang: 'KC-02', namaCabang: 'Surabaya' },
  );
  assert.equal(crossBranch.allowed, false);
  assert.equal(crossBranch.code, 'CROSS_BRANCH_FORBIDDEN');

  const terminal = evaluateAnggotaFileDeletion(
    { kode_cabang: 'KC-01', nama_cabang: 'Bandung', workflow_status: 'disetujui_pp' },
    { isAdminOrPusat: true, kodeCabang: null, namaCabang: null },
  );
  assert.equal(terminal.allowed, false);
  assert.equal(terminal.code, 'WORKFLOW_LOCKED');

  const ownBranch = evaluateAnggotaFileDeletion(
    { kode_cabang: 'KC-01', nama_cabang: 'Bandung', workflow_status: 'menunggu' },
    { isAdminOrPusat: false, kodeCabang: 'KC-01', namaCabang: 'Bandung' },
  );
  assert.equal(ownBranch.allowed, true);
});
