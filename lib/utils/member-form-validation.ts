/**
 * Validasi & sanitasi input untuk `MemberForm` (Tambah / Edit Data Anggota).
 *
 * Aturan field diselaraskan dengan:
 *  - lib/anggota-perubahan.ts (e_ktp, kartu_keluarga, npwp, rt, rw, kode_pos,
 *    nomor_handphone, nomor_telepon, email, tanggal_lahir, tanggal_terima_bantuan)
 *  - lib/anggota-rekening.ts (norek_bank)
 */

import type { CreateAnggotaInput } from '@/lib/supabase';

export type MemberFormErrors = Partial<Record<keyof CreateAnggotaInput, string>>;

/** Ambil hanya digit angka (0-9). */
export function sanitizeDigits(value: string, maxLength?: number): string {
  const digits = value.replace(/\D/g, '');
  return typeof maxLength === 'number' ? digits.slice(0, maxLength) : digits;
}

/** Ambil hanya digit angka dengan optional awalan '+' tunggal untuk nomor HP. */
export function sanitizePhone(value: string, maxLength = 15): string {
  const cleaned = value.replace(/[^\d+]/g, '');
  const withSinglePlus = cleaned.startsWith('+')
    ? `+${cleaned.slice(1).replace(/\+/g, '')}`
    : cleaned.replace(/\+/g, '');
  return withSinglePlus.slice(0, maxLength);
}

/** Tanggal hari ini dalam format YYYY-MM-DD (zona waktu lokal). */
export function getTodayIsoLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isValidIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  return (
    !Number.isNaN(date.getTime()) &&
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HP_REGEX = /^(\+62|62|0)8\d{8,12}$/;
const TELEPON_REGEX = /^0\d{7,12}$/;

/** Validasi seluruh field `MemberForm` dan kembalikan peta pesan error per field. */
export function validateMemberForm(
  data: CreateAnggotaInput,
  today: string = getTodayIsoLocal(),
): MemberFormErrors {
  const errors: MemberFormErrors = {};

  // Status & Kategori (wajib)
  if (!data.kategori_anggota) {
    errors.kategori_anggota = 'Kategori anggota wajib dipilih';
  }
  if (!data.status_anggota) {
    errors.status_anggota = 'Status anggota wajib dipilih';
  }
  if (!data.status_mps) {
    errors.status_mps = 'Status MPS wajib dipilih';
  }
  if (!data.status_iuran) {
    errors.status_iuran = 'Status iuran wajib dipilih';
  }

  // NIK (wajib, angka saja 6–16 digit)
  const nik = (data.nik ?? '').trim();
  if (!nik) {
    errors.nik = 'NIK wajib diisi';
  } else if (!/^\d+$/.test(nik)) {
    errors.nik = 'NIK hanya boleh berisi angka';
  } else if (nik.length < 6 || nik.length > 16) {
    errors.nik = 'NIK harus terdiri dari 6–16 digit angka';
  }

  // Nama Lengkap (wajib)
  const nama = (data.nama_anggota ?? '').trim();
  if (!nama) {
    errors.nama_anggota = 'Nama lengkap wajib diisi';
  } else if (nama.length < 2) {
    errors.nama_anggota = 'Nama lengkap minimal 2 karakter';
  } else if (nama.length > 255) {
    errors.nama_anggota = 'Nama lengkap maksimal 255 karakter';
  }

  // Tempat Lahir
  const tempatLahir = (data.tempat_lahir ?? '').trim();
  if (tempatLahir.length > 100) {
    errors.tempat_lahir = 'Tempat lahir maksimal 100 karakter';
  }

  // Tanggal Lahir
  const tanggalLahir = (data.tanggal_lahir ?? '').trim();
  if (tanggalLahir) {
    if (!isValidIsoDate(tanggalLahir)) {
      errors.tanggal_lahir = 'Format tanggal lahir tidak valid (YYYY-MM-DD)';
    } else if (tanggalLahir > today) {
      errors.tanggal_lahir = 'Tanggal lahir tidak boleh di masa depan';
    }
  }

  // Informasi Organisasi
  const namaCabang = (data.nama_cabang ?? '').trim();
  if (!namaCabang) {
    errors.nama_cabang = 'Nama cabang wajib diisi';
  } else if (namaCabang.length > 100) {
    errors.nama_cabang = 'Nama cabang maksimal 100 karakter';
  }

  if (!data.posisi_kepengurusan) {
    errors.posisi_kepengurusan = 'Posisi kepengurusan wajib dipilih';
  }

  if ((data.kode_cabang ?? '').trim().length > 50) {
    errors.kode_cabang = 'Kode cabang maksimal 50 karakter';
  }
  if ((data.nomor_sk_pensiun ?? '').trim().length > 120) {
    errors.nomor_sk_pensiun = 'Nomor SK pensiun maksimal 120 karakter';
  }
  if ((data.status_kepesertaan ?? '').trim().length > 100) {
    errors.status_kepesertaan = 'Status kepesertaan maksimal 100 karakter';
  }
  if ((data.pasutri ?? '').trim().length > 100) {
    errors.pasutri = 'Pasutri maksimal 100 karakter';
  }
  if ((data.cabang_kelas ?? '').trim().length > 100) {
    errors.cabang_kelas = 'Cabang kelas maksimal 100 karakter';
  }
  if ((data.cabang_area_regional ?? '').trim().length > 100) {
    errors.cabang_area_regional = 'Area regional maksimal 100 karakter';
  }
  if ((data.cabang_area_witel ?? '').trim().length > 100) {
    errors.cabang_area_witel = 'Area witel maksimal 100 karakter';
  }

  // Dokumen (angka saja jika diisi)
  const eKtp = (data.e_ktp ?? '').trim();
  if (eKtp && !/^\d{16}$/.test(eKtp)) {
    errors.e_ktp = 'Nomor E-KTP harus 16 digit angka';
  }

  const kk = (data.kartu_keluarga ?? '').trim();
  if (kk && !/^\d{16}$/.test(kk)) {
    errors.kartu_keluarga = 'Nomor Kartu Keluarga harus 16 digit angka';
  }

  const npwp = (data.npwp ?? '').trim();
  if (npwp && !/^\d{15}$/.test(npwp)) {
    errors.npwp = 'NPWP harus 15 digit angka';
  }

  // Kontak
  const hp = (data.nomor_handphone ?? '').trim();
  if (hp && !HP_REGEX.test(hp)) {
    errors.nomor_handphone =
      'Nomor handphone tidak valid (awali 08, 628, atau +628; 10–15 digit)';
  }

  const telepon = (data.nomor_telepon ?? '').trim();
  if (telepon && !TELEPON_REGEX.test(telepon)) {
    errors.nomor_telepon =
      'Nomor telepon tidak valid (awali 0; 8–13 digit angka)';
  }

  const email = (data.email ?? '').trim();
  if (email && !EMAIL_REGEX.test(email)) {
    errors.email = 'Format email tidak valid';
  }

  if ((data.sosial_media ?? '').trim().length > 100) {
    errors.sosial_media = 'Sosial media maksimal 100 karakter';
  }
  if ((data.kategori_datul ?? '').trim().length > 50) {
    errors.kategori_datul = 'Kategori datul maksimal 50 karakter';
  }
  if ((data.media_datul ?? '').trim().length > 50) {
    errors.media_datul = 'Media datul maksimal 50 karakter';
  }

  // Alamat (wajib)
  const alamat = (data.alamat ?? '').trim();
  if (!alamat) {
    errors.alamat = 'Alamat wajib diisi';
  } else if (alamat.length > 500) {
    errors.alamat = 'Alamat maksimal 500 karakter';
  }

  const rt = (data.rt ?? '').trim();
  if (rt && !/^\d{1,3}$/.test(rt)) {
    errors.rt = 'RT harus maksimal 3 digit angka';
  }

  const rw = (data.rw ?? '').trim();
  if (rw && !/^\d{1,3}$/.test(rw)) {
    errors.rw = 'RW harus maksimal 3 digit angka';
  }

  const kodePos = (data.kode_pos ?? '').trim();
  if (kodePos && !/^\d{5}$/.test(kodePos)) {
    errors.kode_pos = 'Kode pos harus 5 digit angka';
  }

  // Data Keuangan
  const besaranIuran = Number(data.besaran_iuran ?? 0);
  if (Number.isNaN(besaranIuran) || besaranIuran < 0) {
    errors.besaran_iuran = 'Besaran iuran tidak boleh negatif';
  }

  if ((data.nama_bank ?? '').trim().length > 100) {
    errors.nama_bank = 'Nama bank maksimal 100 karakter';
  }

  const norek = (data.norek_bank ?? '').trim();
  if (norek && !/^\d{8,16}$/.test(norek)) {
    errors.norek_bank = 'Nomor rekening harus 8–16 digit angka';
  }

  // Data BPJS
  if ((data.bpjs_kelas ?? '').trim().length > 10) {
    errors.bpjs_kelas = 'Kelas BPJS maksimal 10 karakter';
  }

  // Bantuan Sosial
  if ((data.kategori_bantuan ?? '').trim().length > 50) {
    errors.kategori_bantuan = 'Kategori bantuan maksimal 50 karakter';
  }

  const tglBantuan = (data.tanggal_terima_bantuan ?? '').trim();
  if (tglBantuan) {
    if (!isValidIsoDate(tglBantuan)) {
      errors.tanggal_terima_bantuan =
        'Format tanggal terima bantuan tidak valid (YYYY-MM-DD)';
    } else if (tglBantuan > today) {
      errors.tanggal_terima_bantuan =
        'Tanggal terima bantuan tidak boleh di masa depan';
    }
  }

  // Data Mutasi
  if ((data.alasan_mutasi ?? '').trim().length > 500) {
    errors.alasan_mutasi = 'Alasan mutasi maksimal 500 karakter';
  }

  const tglMutasi = (data.tanggal_mutasi ?? '').trim();
  if (tglMutasi && !isValidIsoDate(tglMutasi)) {
    errors.tanggal_mutasi = 'Format tanggal mutasi tidak valid (YYYY-MM-DD)';
  }

  if ((data.cabang_pengajuan_mutasi ?? '').trim().length > 100) {
    errors.cabang_pengajuan_mutasi =
      'Cabang pengajuan mutasi maksimal 100 karakter';
  }
  if ((data.pusat_pengesahan_mutasi ?? '').trim().length > 100) {
    errors.pusat_pengesahan_mutasi =
      'Pusat pengesahan mutasi maksimal 100 karakter';
  }

  return errors;
}

/** Label helper untuk merapikan payload sebelum dikirim (trim string). */
export function sanitizeMemberPayload(
  data: CreateAnggotaInput,
): CreateAnggotaInput {
  return {
    ...data,
    nik: data.nik.trim(),
    nama_anggota: data.nama_anggota.trim(),
    nama_cabang: data.nama_cabang.trim(),
    alamat: (data.alamat ?? '').trim(),
    email: (data.email ?? '').trim(),
    nomor_handphone: (data.nomor_handphone ?? '').trim(),
    nomor_telepon: (data.nomor_telepon ?? '').trim(),
    e_ktp: (data.e_ktp ?? '').trim(),
    kartu_keluarga: (data.kartu_keluarga ?? '').trim(),
    npwp: (data.npwp ?? '').trim(),
    rt: (data.rt ?? '').trim(),
    rw: (data.rw ?? '').trim(),
    kode_pos: (data.kode_pos ?? '').trim(),
    norek_bank: (data.norek_bank ?? '').trim(),
    tempat_lahir: (data.tempat_lahir ?? '').trim(),
    kode_cabang: (data.kode_cabang ?? '').trim(),
    nomor_sk_pensiun: (data.nomor_sk_pensiun ?? '').trim(),
    status_kepesertaan: (data.status_kepesertaan ?? '').trim(),
    pasutri: (data.pasutri ?? '').trim(),
    cabang_kelas: (data.cabang_kelas ?? '').trim(),
    cabang_area_regional: (data.cabang_area_regional ?? '').trim(),
    cabang_area_witel: (data.cabang_area_witel ?? '').trim(),
    sosial_media: (data.sosial_media ?? '').trim(),
    kategori_datul: (data.kategori_datul ?? '').trim(),
    media_datul: (data.media_datul ?? '').trim(),
    nama_bank: (data.nama_bank ?? '').trim(),
    bpjs_kelas: (data.bpjs_kelas ?? '').trim(),
    kategori_bantuan: (data.kategori_bantuan ?? '').trim(),
    alasan_mutasi: (data.alasan_mutasi ?? '').trim(),
    cabang_pengajuan_mutasi: (data.cabang_pengajuan_mutasi ?? '').trim(),
    pusat_pengesahan_mutasi: (data.pusat_pengesahan_mutasi ?? '').trim(),
  };
}
