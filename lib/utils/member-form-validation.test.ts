import assert from 'node:assert/strict';
import test from 'node:test';
import type { CreateAnggotaInput } from '@/lib/supabase';
import {
  sanitizeDigits,
  sanitizeMemberPayload,
  sanitizePhone,
  validateMemberForm,
} from './member-form-validation';

const validBase: CreateAnggotaInput = {
  nik: '3201123456789012',
  nama_anggota: 'Budi Santoso',
  kategori_anggota: 'biasa',
  status_anggota: 'pegawai',
  status_mps: 'non_mps',
  status_iuran: 'iuran',
  nama_cabang: 'JAKARTA PUSAT',
  posisi_kepengurusan: 'anggota',
  alamat: 'Jl. Merdeka No. 1',
};

const TODAY = '2026-12-21';

test('sanitizeDigits hanya mempertahankan angka dan menghormati maxLength', () => {
  assert.equal(sanitizeDigits('32a01-b1234 5678'), '320112345678');
  assert.equal(sanitizeDigits('1234567890', 5), '12345');
  assert.equal(sanitizeDigits('abc'), '');
});

test('sanitizePhone mempertahankan + tunggal di awal dan angka', () => {
  assert.equal(sanitizePhone('+62abc812+3456-7890'), '+6281234567890');
  assert.equal(sanitizePhone('0812-3456-7890'), '081234567890');
  assert.equal(sanitizePhone('08123456789012345678', 15), '081234567890123');
});

test('validateMemberForm lolos untuk data wajib yang valid', () => {
  const errors = validateMemberForm(validBase, TODAY);
  assert.deepEqual(errors, {});
});

test('validateMemberForm menolak NIK huruf, kosong, terlalu pendek, terlalu panjang', () => {
  assert.ok(validateMemberForm({ ...validBase, nik: '' }, TODAY).nik);
  assert.ok(validateMemberForm({ ...validBase, nik: '3201ABC' }, TODAY).nik);
  assert.ok(validateMemberForm({ ...validBase, nik: '12345' }, TODAY).nik);
  assert.ok(
    validateMemberForm({ ...validBase, nik: '12345678901234567' }, TODAY).nik,
  );
  // NIK karyawan 6 digit maupun KTP 16 digit diterima
  assert.equal(
    validateMemberForm({ ...validBase, nik: '123456' }, TODAY).nik,
    undefined,
  );
  assert.equal(
    validateMemberForm({ ...validBase, nik: '3201123456789012' }, TODAY).nik,
    undefined,
  );
});

test('validateMemberForm memvalidasi dokumen, kontak, alamat, dan rekening', () => {
  const errors = validateMemberForm(
    {
      ...validBase,
      e_ktp: '12345',
      kartu_keluarga: 'abcdef',
      npwp: '1234567890',
      nomor_handphone: '12345',
      nomor_telepon: '81234567',
      email: 'bukan-email',
      rt: '1234',
      rw: 'ab',
      kode_pos: '123',
      besaran_iuran: -500,
      norek_bank: '1234',
      tanggal_lahir: '2026-12-22',
      tanggal_terima_bantuan: '2027-01-01',
    },
    TODAY,
  );

  assert.ok(errors.e_ktp);
  assert.ok(errors.kartu_keluarga);
  assert.ok(errors.npwp);
  assert.ok(errors.nomor_handphone);
  assert.ok(errors.nomor_telepon);
  assert.ok(errors.email);
  assert.ok(errors.rt);
  assert.ok(errors.rw);
  assert.ok(errors.kode_pos);
  assert.ok(errors.besaran_iuran);
  assert.ok(errors.norek_bank);
  assert.ok(errors.tanggal_lahir);
  assert.ok(errors.tanggal_terima_bantuan);
});

test('validateMemberForm menerima field opsional dengan format valid', () => {
  const errors = validateMemberForm(
    {
      ...validBase,
      e_ktp: '3201123456789012',
      kartu_keluarga: '3201123456789013',
      npwp: '123456789012345',
      nomor_handphone: '+6281234567890',
      nomor_telepon: '0211234567',
      email: 'budi@contoh.com',
      rt: '001',
      rw: '002',
      kode_pos: '10110',
      besaran_iuran: 50000,
      norek_bank: '123456789012',
      tanggal_lahir: '1965-05-10',
      tanggal_terima_bantuan: '2026-12-21',
      tanggal_mutasi: '2026-12-01',
    },
    TODAY,
  );

  assert.deepEqual(errors, {});
});

test('sanitizeMemberPayload melakukan trim pada string', () => {
  const cleaned = sanitizeMemberPayload({
    ...validBase,
    nik: '  3201123456789012  ',
    nama_anggota: '  Budi Santoso  ',
    nama_cabang: '  JAKARTA PUSAT ',
    alamat: '  Jl. Merdeka No. 1  ',
    email: '  budi@contoh.com ',
  });

  assert.equal(cleaned.nik, '3201123456789012');
  assert.equal(cleaned.nama_anggota, 'Budi Santoso');
  assert.equal(cleaned.nama_cabang, 'JAKARTA PUSAT');
  assert.equal(cleaned.alamat, 'Jl. Merdeka No. 1');
  assert.equal(cleaned.email, 'budi@contoh.com');
});
