import assert from 'node:assert/strict';
import test from 'node:test';
import { mapDocumentVerifications } from './dakem-verify-map';

test('mapDocumentVerifications: memetakan key file_* ke kolom DB aktual termasuk file_e_ktp dan surat pernyataan', () => {
  const res = mapDocumentVerifications({
    file_e_ktp: { verified: true },
    file_surat_pernyataan_ahli_waris: { verified: false },
    file_surat_kematian: { verified: true },
    file_sk_pensiun: { verified: true },
    file_kartu_keluarga: { verified: true },
    file_surat_nikah: { verified: false },
    file_surat_keterangan: { verified: true },
    file_dokumen_pendukung: { verified: true },
    file_buku_rekening: true,
    file_surat_kuasa: false,
  });

  assert.equal(res.valid, true);
  if (res.valid) {
    assert.deepEqual(res.columns, {
      dokumen_ktp_ahli_waris_verified: true,
      dokumen_surat_pernyataan_verified: false,
      dokumen_surat_kematian_verified: true,
      dokumen_sk_pensiun_verified: true,
      dokumen_kartu_keluarga_verified: true,
      dokumen_surat_nikah_verified: false,
      dokumen_surat_keterangan_verified: true,
      dokumen_pendukung_verified: true,
      dokumen_buku_rekening_verified: true,
      dokumen_surat_kuasa_verified: false,
    });
  }
});

test('mapDocumentVerifications: menolak key tidak dikenal agar tidak memicu error DB 42703', () => {
  const res = mapDocumentVerifications({
    file_e_ktp: { verified: true },
    file_kolom_palsu: { verified: true },
    is_approved: true,
  });

  assert.equal(res.valid, false);
  if (!res.valid) {
    assert.deepEqual(res.invalidKeys, ['file_kolom_palsu', 'is_approved']);
  }
});

test('mapDocumentVerifications: menerima undefined/null sebagai objek kosong dan menolak non-objek', () => {
  assert.deepEqual(mapDocumentVerifications(undefined), { valid: true, columns: {} });
  assert.deepEqual(mapDocumentVerifications(null), { valid: true, columns: {} });
  assert.equal(mapDocumentVerifications(['file_e_ktp']).valid, false);
  assert.equal(mapDocumentVerifications('invalid').valid, false);
});
