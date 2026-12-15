import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildPcClaimVisibilityFilter,
  canActorViewDakemClaim,
  sanitizeDakemClaimForActor,
} from './dakem-visibility';

const PUSAT = { isPusat: true, userId: 'u-pp', kodeCabang: null, namaCabang: null };
const PC_BDG = { isPusat: false, userId: 'u-bdg', kodeCabang: 'KC-BDG', namaCabang: 'Bandung' };
const PC_JKT = { isPusat: false, userId: 'u-jkt', kodeCabang: 'KC-JKT', namaCabang: 'Jakarta' };

test('canActorViewDakemClaim: Pusat melihat semua tanpa masking; PC hanya melihat milik sendiri atau tersedia', () => {
  const claimedBdg = {
    claim_status: 'diklaim',
    cabang_pemilik_kode: 'KC-BDG',
    cabang_asal_melapor: 'Bandung',
  };
  const available = {
    claim_status: 'tersedia',
    cabang_pemilik_kode: null,
    cabang_asal_melapor: 'Surabaya',
  };

  assert.deepEqual(canActorViewDakemClaim(claimedBdg, PUSAT), {
    allowed: true,
    maskHeirPii: false,
  });
  assert.deepEqual(canActorViewDakemClaim(claimedBdg, PC_BDG), {
    allowed: true,
    maskHeirPii: false,
  });

  // Cabang lain tidak boleh melihat klaim yang sudah diklaim Bandung
  const cross = canActorViewDakemClaim(claimedBdg, PC_JKT);
  assert.equal(cross.allowed, false);

  // Klaim 'tersedia' boleh dilihat PC tetapi PII ahli waris wajib dimasking
  assert.deepEqual(canActorViewDakemClaim(available, PC_JKT), {
    allowed: true,
    maskHeirPii: true,
  });
});

test('sanitizeDakemClaimForActor: menyamarkan PII ahli waris pada klaim tersedia, namun utuh untuk pemilik & Pusat', () => {
  const claim = {
    id: 'dk-1',
    nama_anggota: 'Budi',
    claim_status: 'tersedia',
    cabang_pemilik_kode: null,
    cabang_asal_melapor: 'Surabaya',
    nik_ahli_waris: '3273011234567890',
    no_hp_ahli_waris: '081234567890',
    alamat_ahli_waris: 'Jl. Merdeka No. 10 Surabaya',
  };

  const forPc = sanitizeDakemClaimForActor(claim, PC_JKT);
  assert.equal(forPc.nama_anggota, 'Budi');
  assert.notEqual(forPc.nik_ahli_waris, claim.nik_ahli_waris);
  assert.ok(String(forPc.nik_ahli_waris).startsWith('****'));
  assert.ok(String(forPc.no_hp_ahli_waris).startsWith('****'));
  assert.ok(String(forPc.alamat_ahli_waris).startsWith('****'));

  // Pusat tetap melihat penuh
  const forPusat = sanitizeDakemClaimForActor(claim, PUSAT);
  assert.equal(forPusat.nik_ahli_waris, claim.nik_ahli_waris);
  assert.equal(forPusat.no_hp_ahli_waris, claim.no_hp_ahli_waris);
  assert.equal(forPusat.alamat_ahli_waris, claim.alamat_ahli_waris);

  // Cabang pemilik melihat penuh
  const ownClaim = { ...claim, claim_status: 'diklaim', cabang_pemilik_kode: 'KC-BDG' };
  const forOwner = sanitizeDakemClaimForActor(ownClaim, PC_BDG);
  assert.equal(forOwner.nik_ahli_waris, claim.nik_ahli_waris);
});

test('buildPcClaimVisibilityFilter: menyertakan tersedia, cabang_pemilik_kode, dan sanitasi karakter filter', () => {
  const filter = buildPcClaimVisibilityFilter({
    kode_cabang: 'KC-BDG',
    nama_cabang: 'Bandung',
  });
  assert.ok(filter.includes('claim_status.eq.tersedia'));
  assert.ok(filter.includes('cabang_pemilik_kode.ilike."KC-BDG"'));
  assert.ok(filter.includes('cabang_asal_melapor.ilike."Bandung"'));

  const unlinked = buildPcClaimVisibilityFilter({
    kode_cabang: null,
    nama_cabang: null,
  });
  assert.equal(unlinked, 'claim_status.eq.tersedia');
});
