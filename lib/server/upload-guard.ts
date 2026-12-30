/**
 * Upload Guard — aturan keamanan murni untuk POST/DELETE /api/upload (C3).
 *
 * Dipisah dari route handler agar seluruh aturan permission per bucket,
 * validasi path, kepemilikan cabang, dan proteksi status pengajuan dapat
 * diuji unit secara deterministik.
 */

import { PERMISSIONS } from '@/lib/rbac';
import {
  canEditClaim,
  type DakemClaimAssignment,
} from '@/lib/server/dakem-claim-rules';
import { CABANG_EDITABLE_STATUSES } from '@/lib/server/dakem-enforcement-rules';

export type UploadBucket = 'dana-kematian' | 'anggota';

export const ALLOWED_UPLOAD_BUCKETS = new Set<string>([
  'dana-kematian',
  'anggota',
]);

export const DANA_KEMATIAN_VALID_FOLDERS = new Set<string>([
  'sk-pensiun',
  'surat-kematian',
  'surat-pernyataan-ahli-waris',
  'kartu-keluarga',
  'e-ktp',
  'surat-nikah',
  'surat-keterangan',
  'dokumen-pendukung',
  'bukti-penyerahan',
  'laporan-cabang',
  'laporan-periode',
]);

export const ANGGOTA_VALID_FOLDERS = new Set<string>([
  'gambar-kondisi-tempat-tinggal',
  'e-ktp',
  'kartu-keluarga',
  'npwp',
  'surat-kematian',
  'surat-pengakhiran',
  'sk-pengangkatan',
  'sk-pemberhentian',
  'dokumen-rekening',
  'dokumen-iuran',
  'dokumen-lainnya',
]);

/**
 * Status Dana Kematian di mana dokumen yang terikat TIDAK BOLEH dihapus
 * melalui /api/upload (termasuk oleh Pusat/admin) demi integritas berkas audit.
 */
export const DAKEM_LOCKED_DELETE_STATUSES = new Set<string>([
  'proses_pusat',
  'selesai',
  'ditolak',
  'batal',
]);

/**
 * Status terminal workflow keanggotaan (pengakhiran / kepengurusan) yang
 * mengunci penghapusan dokumen pendukung.
 */
export const WORKFLOW_LOCKED_DELETE_STATUSES = new Set<string>([
  'disetujui_pp',
  'ditolak',
  'dibatalkan',
]);

export function isValidUploadBucket(bucket: string | null | undefined): bucket is UploadBucket {
  return !!bucket && ALLOWED_UPLOAD_BUCKETS.has(bucket);
}

export function isValidUploadFolder(bucket: UploadBucket, folder: string | null | undefined): boolean {
  if (!folder) return false;
  return bucket === 'dana-kematian'
    ? DANA_KEMATIAN_VALID_FOLDERS.has(folder)
    : ANGGOTA_VALID_FOLDERS.has(folder);
}

/**
 * Daftar permission yang diizinkan untuk upload/delete pada bucket & folder
 * tertentu (selaras dengan /api/files + peran pengelola masing-masing modul).
 * Administrator selalu lolos melalui `guardPermissions` / `hasAnyPermission`.
 */
export function getRequiredUploadPermissions(
  bucket: UploadBucket,
  folder?: string | null,
): string[] {
  if (bucket === 'dana-kematian') {
    const base: string[] = [
      PERMISSIONS.MANAGE_DANA_KEMATIAN,
      PERMISSIONS.DAKEM_MANAGE_PC,
      PERMISSIONS.DAKEM_VERIFY_PP,
    ];
    if (folder === 'laporan-periode') {
      base.push(PERMISSIONS.MANAGE_LAPORAN);
    }
    return base;
  }

  return [
    PERMISSIONS.MANAGE_KEANGGOTAAN,
    PERMISSIONS.MANAGE_KEMATIAN_ANGGOTA,
    PERMISSIONS.MANAGE_PENGAKHIRAN_KEANGGOTAAN,
    PERMISSIONS.MANAGE_PERUBAHAN_KEPENGURUSAN,
    PERMISSIONS.DAKEM_MANAGE_PC,
    PERMISSIONS.DAKEM_VERIFY_PP,
  ];
}

/**
 * Ekstrak dan validasi path relatif (`<folder>/<filename>`) dari URL publik
 * Supabase Storage, URL `/api/files?...`, atau path relatif langsung.
 * Menolak path traversal (`..`), karakter tak valid, dan folder di luar daftar.
 */
export function extractAndValidateStoragePath(
  fileUrl: string,
  bucket: UploadBucket,
): { valid: true; path: string; folder: string } | { valid: false; error: string } {
  if (!fileUrl || !fileUrl.trim()) {
    return { valid: false, error: 'URL file wajib diisi.' };
  }

  let candidatePath = '';
  const trimmed = fileUrl.trim();

  if (trimmed.startsWith('/api/files')) {
    try {
      const parsed = new URL(trimmed, 'http://localhost');
      const urlBucket = parsed.searchParams.get('bucket');
      if (urlBucket && urlBucket !== bucket) {
        return { valid: false, error: 'Bucket pada URL tidak sesuai parameter bucket.' };
      }
      candidatePath = parsed.searchParams.get('path') || '';
    } catch {
      return { valid: false, error: 'Format URL file tidak valid.' };
    }
  } else if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      const parts = parsed.pathname.split('/').filter(Boolean);
      const bucketIdx = parts.indexOf(bucket);
      if (bucketIdx === -1 || bucketIdx + 1 >= parts.length) {
        return { valid: false, error: 'URL tidak mengarah ke bucket yang diminta.' };
      }
      candidatePath = decodeURIComponent(parts.slice(bucketIdx + 1).join('/'));
    } catch {
      return { valid: false, error: 'Format URL storage tidak valid.' };
    }
  } else {
    candidatePath = trimmed.replace(/^\/+/, '');
  }

  if (!candidatePath || candidatePath.length > 512 || candidatePath.includes('..')) {
    return { valid: false, error: 'Path dokumen tidak valid.' };
  }

  // Izinkan nama file umum (termasuk spasi/kurung jika ada pada file lama),
  // tapi tolak slash ganda, traversal, atau karakter kontrol/filter PostgREST.
  const segments = candidatePath.split('/');
  if (segments.length !== 2) {
    return { valid: false, error: 'Path dokumen harus berformat <folder>/<nama-file>.' };
  }

  const [folder, filename] = segments;
  if (!isValidUploadFolder(bucket, folder)) {
    return { valid: false, error: `Folder '${folder}' tidak valid untuk bucket ${bucket}.` };
  }

  if (!filename || !/^[A-Za-z0-9._ ()-]+$/.test(filename)) {
    return { valid: false, error: 'Nama file pada path tidak valid.' };
  }

  return { valid: true, path: `${folder}/${filename}`, folder };
}

export interface UploadDeleteDecision {
  allowed: boolean;
  status?: 403;
  code?: 'CLAIM_LOCKED' | 'WORKFLOW_LOCKED' | 'CROSS_BRANCH_FORBIDDEN';
  message?: string;
}

function normBranch(v: string | null | undefined): string {
  return (v || '').trim().toLowerCase();
}

function isSameBranch(a: string | null | undefined, b: string | null | undefined): boolean {
  const na = normBranch(a);
  const nb = normBranch(b);
  return !!na && !!nb && na === nb;
}

/**
 * Evaluasi apakah dokumen yang terikat pada sebuah pengajuan Dana Kematian
 * boleh dihapus oleh aktor saat ini.
 */
export function evaluateDakemFileDeletion(
  claim: DakemClaimAssignment & { cabang_asal_melapor?: string | null },
  actor: {
    userId: string;
    isPusat: boolean;
    kodeCabang?: string | null;
    namaCabang?: string | null;
  },
): UploadDeleteDecision {
  const status = String(claim.status_proses || '');

  // 1) Status proses_pusat dan status terminal (selesai / ditolak / batal)
  //    selalu mengunci penghapusan dokumen untuk menjaga bukti audit.
  if (DAKEM_LOCKED_DELETE_STATUSES.has(status)) {
    return {
      allowed: false,
      status: 403,
      code: 'CLAIM_LOCKED',
      message: `Dokumen tidak dapat dihapus karena pengajuan sedang berstatus '${status}'.`,
    };
  }

  // 2) User cabang tidak boleh menghapus dokumen setelah pengajuan melewati tahap editable.
  if (!actor.isPusat && !CABANG_EDITABLE_STATUSES.includes(status)) {
    return {
      allowed: false,
      status: 403,
      code: 'CLAIM_LOCKED',
      message: `Dokumen pengajuan berstatus '${status}' bersifat read-only bagi cabang dan tidak dapat dihapus.`,
    };
  }

  // 3) User cabang hanya boleh menghapus dokumen milik cabangnya sendiri.
  if (!actor.isPusat) {
    const ownership = canEditClaim(claim, {
      isPusat: false,
      userId: actor.userId,
      kodeCabang: actor.kodeCabang || actor.namaCabang || null,
      namaCabang: actor.namaCabang,
    });
    if (!ownership.allowed) {
      return {
        allowed: false,
        status: 403,
        code: 'CROSS_BRANCH_FORBIDDEN',
        message:
          ownership.reason ||
          'Anda tidak memiliki akses untuk menghapus dokumen milik cabang lain.',
      };
    }
  }

  return { allowed: true };
}

/**
 * Evaluasi apakah dokumen di bucket `anggota` yang terikat pada record anggota
 * atau pengajuan workflow keanggotaan boleh dihapus.
 */
export function evaluateAnggotaFileDeletion(
  binding: {
    kode_cabang?: string | null;
    nama_cabang?: string | null;
    workflow_status?: string | null;
  },
  actor: {
    isAdminOrPusat: boolean;
    kodeCabang?: string | null;
    namaCabang?: string | null;
  },
): UploadDeleteDecision {
  const wfStatus = binding.workflow_status ? String(binding.workflow_status) : '';
  if (wfStatus && WORKFLOW_LOCKED_DELETE_STATUSES.has(wfStatus)) {
    return {
      allowed: false,
      status: 403,
      code: 'WORKFLOW_LOCKED',
      message: `Dokumen tidak dapat dihapus karena pengajuan sudah berstatus '${wfStatus}'.`,
    };
  }

  if (!actor.isAdminOrPusat) {
    const branchMatch =
      isSameBranch(binding.kode_cabang, actor.kodeCabang) ||
      isSameBranch(binding.nama_cabang, actor.namaCabang) ||
      isSameBranch(binding.nama_cabang, actor.kodeCabang) ||
      isSameBranch(binding.kode_cabang, actor.namaCabang);

    if (!branchMatch) {
      return {
        allowed: false,
        status: 403,
        code: 'CROSS_BRANCH_FORBIDDEN',
        message: 'Anda hanya dapat menghapus dokumen milik cabang Anda sendiri.',
      };
    }
  }

  return { allowed: true };
}
