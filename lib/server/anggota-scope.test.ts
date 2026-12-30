import assert from 'node:assert/strict';
import test from 'node:test';
import { PERMISSIONS } from '@/lib/rbac';
import {
  evaluateAnggotaCabangScope,
  evaluateTwoStageWorkflowActor,
  isAdminRoleUser,
  isPusatOrAdminUser,
} from './anggota-scope';

test('isAdminRoleUser & isPusatOrAdminUser membedakan admin, pusat, dan cabang', () => {
  assert.equal(isAdminRoleUser({ role: { slug: 'administrator' } }), true);
  assert.equal(isAdminRoleUser({ role: { slug: 'pc_staff' } }), false);

  assert.equal(isPusatOrAdminUser({ role: { slug: 'administrator' } }), true);
  assert.equal(isPusatOrAdminUser({ role: { slug: 'pp_kepala' } }), true);
  assert.equal(isPusatOrAdminUser({ role: { slug: 'ketua-umum' } }), true);
  assert.equal(isPusatOrAdminUser({ role: { slug: 'ketua-1' } }), true);
  assert.equal(isPusatOrAdminUser({ role: { slug: 'kabid-sekretariat-sisfo' } }), true);
  assert.equal(isPusatOrAdminUser({ role: { slug: 'kabid-kesejahteraan' } }), true);
  assert.equal(isPusatOrAdminUser({ role: { slug: 'kabid-keuangan' } }), true);
  assert.equal(
    isPusatOrAdminUser({
      role: {
        slug: 'custom_pp',
        permissions: [{ permission: { slug: PERMISSIONS.DAKEM_VERIFY_PP } }],
      },
    }),
    true,
  );
  assert.equal(isPusatOrAdminUser({ role: { slug: 'pc_staff' } }), false);
  assert.equal(isPusatOrAdminUser({ role: { slug: 'pc_kepala' } }), false);
});

test('evaluateAnggotaCabangScope: Pusat/Admin selalu lolos lintas cabang', () => {
  const res = evaluateAnggotaCabangScope(
    { isPusatOrAdmin: true, kodeCabang: null, namaCabang: null },
    { kode_cabang: 'KC-01', nama_cabang: 'Bandung' },
  );
  assert.equal(res.allowed, true);
});

test('evaluateAnggotaCabangScope: user cabang cocok kode_cabang / nama_cabang lolos, cabang lain ditolak', () => {
  assert.equal(
    evaluateAnggotaCabangScope(
      { isPusatOrAdmin: false, kodeCabang: 'KC-BDG', namaCabang: 'Bandung' },
      { kode_cabang: 'kc-bdg', nama_cabang: 'Bandung' },
    ).allowed,
    true,
  );

  // Legacy record tanpa kode_cabang → cocok via nama_cabang
  assert.equal(
    evaluateAnggotaCabangScope(
      { isPusatOrAdmin: false, kodeCabang: 'KC-BDG', namaCabang: 'Bandung' },
      { kode_cabang: null, nama_cabang: 'bandung' },
    ).allowed,
    true,
  );

  // Lintas cabang → ditolak
  assert.equal(
    evaluateAnggotaCabangScope(
      { isPusatOrAdmin: false, kodeCabang: 'KC-BDG', namaCabang: 'Bandung' },
      { kode_cabang: 'KC-JKT', nama_cabang: 'Jakarta' },
    ).allowed,
    false,
  );

  // User cabang tanpa keterhubungan anggota/cabang → fail-closed ditolak
  assert.equal(
    evaluateAnggotaCabangScope(
      { isPusatOrAdmin: false, kodeCabang: null, namaCabang: null },
      { kode_cabang: 'KC-BDG', nama_cabang: 'Bandung' },
    ).allowed,
    false,
  );
});

test('evaluateTwoStageWorkflowActor: PC tidak boleh menyetujui tahap akhir (disetujui_pp) atau menolak tahap Pusat', () => {
  const pcUser = { id: 'u-pc', role: { slug: 'pc_kepala' } };
  const pcBranch = { kodeCabang: 'KC-BDG', namaCabang: 'Bandung' };
  const subBranch = { kode_cabang: 'KC-BDG', nama_cabang: 'Bandung' };

  // PC verifikasi cabang sendiri (menunggu → diverifikasi_pc): BOLEH
  assert.equal(
    evaluateTwoStageWorkflowActor({
      user: pcUser,
      actorBranch: pcBranch,
      currentStatus: 'menunggu',
      targetStatus: 'diverifikasi_pc',
      submissionBranch: subBranch,
    }).allowed,
    true,
  );

  // PC mencoba approve PP (diverifikasi_pc → disetujui_pp): DITOLAK
  assert.equal(
    evaluateTwoStageWorkflowActor({
      user: pcUser,
      actorBranch: pcBranch,
      currentStatus: 'diverifikasi_pc',
      targetStatus: 'disetujui_pp',
      submissionBranch: subBranch,
    }).allowed,
    false,
  );

  // PC mencoba menolak pengajuan yang sudah di tahap diverifikasi_pc: DITOLAK
  assert.equal(
    evaluateTwoStageWorkflowActor({
      user: pcUser,
      actorBranch: pcBranch,
      currentStatus: 'diverifikasi_pc',
      targetStatus: 'ditolak',
      submissionBranch: subBranch,
    }).allowed,
    false,
  );

  // PC mencoba memverifikasi pengajuan milik cabang lain: DITOLAK
  assert.equal(
    evaluateTwoStageWorkflowActor({
      user: pcUser,
      actorBranch: pcBranch,
      currentStatus: 'menunggu',
      targetStatus: 'diverifikasi_pc',
      submissionBranch: { kode_cabang: 'KC-SBY', nama_cabang: 'Surabaya' },
    }).allowed,
    false,
  );
});

test('evaluateTwoStageWorkflowActor: PP & Administrator boleh memutuskan disetujui_pp dan ditolak', () => {
  const ppUser = { id: 'u-pp', role: { slug: 'pp_kepala' } };
  const adminUser = { id: 'u-adm', role: { slug: 'administrator' } };
  const emptyBranch = { kodeCabang: null, namaCabang: null };
  const subBranch = { kode_cabang: 'KC-BDG', nama_cabang: 'Bandung' };

  assert.equal(
    evaluateTwoStageWorkflowActor({
      user: ppUser,
      actorBranch: emptyBranch,
      currentStatus: 'diverifikasi_pc',
      targetStatus: 'disetujui_pp',
      submissionBranch: subBranch,
    }).allowed,
    true,
  );

  assert.equal(
    evaluateTwoStageWorkflowActor({
      user: adminUser,
      actorBranch: emptyBranch,
      currentStatus: 'diverifikasi_pc',
      targetStatus: 'ditolak',
      submissionBranch: subBranch,
    }).allowed,
    true,
  );
});
