/**
 * Pure domain rules for branch scoping (H1) & PC vs PP workflow role separation (H2).
 * Tanpa dependency database/NextAuth agar mudah diuji unit.
 */

import { PERMISSIONS } from '@/lib/rbac';

export const ADMIN_ROLE_SLUGS = ['admin', 'administrator', 'owner'] as const;

export const PUSAT_ROLE_SLUGS = [
  ...ADMIN_ROLE_SLUGS,
  'ketua-umum',
  'ketua-1',
  'ketua-2',
  'ketua-bidang-pelayanan',
  'ketua-badan-pengawas-pusat',
  'anggota-badan-pengawas-pusat',
  'kabid-kesejahteraan',
  'kabid-keuangan',
  'kabid-komunikasi-informasi',
  'kabid-legal-advokasi',
  'kabid-pengembangan-usaha-training',
  'kabid-perencanaan-organisasi-keanggotaan',
  'kabid-sekretariat-sisfo',
  'kabid-umum-ibo',
  'kabid-usaha',
  'pp_kepala',
  'pp_staff',
  'keuangan',
] as const;

const PUSAT_PERMISSION_SLUGS = new Set<string>([
  PERMISSIONS.ALL_ACCESS,
  PERMISSIONS.DAKEM_VERIFY_PP,
  'dana_kematian_pp_approve_claim',
  'dana_kematian_pp_verify_documents',
  'dana_kematian_admin_full_access',
]);

export interface ActorLike {
  id?: string | null;
  role?: {
    slug?: string | null;
    permissions?: Array<{
      permission?: { slug?: string | null } | null;
    }> | null;
  } | null;
}

export interface BranchTarget {
  kode_cabang?: string | null;
  nama_cabang?: string | null;
}

export interface ActorBranchInfo {
  kodeCabang: string | null;
  namaCabang: string | null;
}

export interface ScopeDecision {
  allowed: boolean;
  message?: string;
}

/** Apakah aktor adalah superuser/administrator aplikasi. */
export function isAdminRoleUser(user: ActorLike | null | undefined): boolean {
  const slug = (user?.role?.slug || '').trim().toLowerCase();
  return (ADMIN_ROLE_SLUGS as readonly string[]).includes(slug);
}

/**
 * Apakah aktor berkedudukan di Pengurus Pusat (PP) atau Administrator.
 * User Pusat/Admin tidak dibatasi cakupan satu cabang dan berwenang
 * memutuskan persetujuan tahap PP (`disetujui_pp`).
 */
export function isPusatOrAdminUser(user: ActorLike | null | undefined): boolean {
  if (!user) return false;
  const slug = (user.role?.slug || '').trim().toLowerCase();
  if ((PUSAT_ROLE_SLUGS as readonly string[]).includes(slug)) {
    return true;
  }
  const perms = user.role?.permissions ?? [];
  return perms.some((rp) => {
    const pSlug = rp?.permission?.slug;
    return !!pSlug && PUSAT_PERMISSION_SLUGS.has(pSlug);
  });
}

function norm(value: string | null | undefined): string {
  return (value || '').trim().toLowerCase();
}

/**
 * Evaluasi apakah aktor diizinkan mengakses/memodifikasi data anggota pada
 * cabang target (anti-IDOR lintas cabang).
 */
export function evaluateAnggotaCabangScope(
  actor: { isPusatOrAdmin: boolean; kodeCabang?: string | null; namaCabang?: string | null },
  target: BranchTarget,
): ScopeDecision {
  if (actor.isPusatOrAdmin) {
    return { allowed: true };
  }

  const actorKode = norm(actor.kodeCabang);
  const actorNama = norm(actor.namaCabang);
  if (!actorKode && !actorNama) {
    return {
      allowed: false,
      message:
        'Akun Anda belum terhubung dengan data cabang anggota sehingga tidak dapat mengakses data anggota ini.',
    };
  }

  const targetKode = norm(target.kode_cabang);
  const targetNama = norm(target.nama_cabang);

  if (actorKode && targetKode) {
    if (actorKode === targetKode) {
      return { allowed: true };
    }
    return {
      allowed: false,
      message: 'Anda tidak memiliki akses ke data anggota dari cabang lain.',
    };
  }

  if (actorNama && targetNama && actorNama === targetNama) {
    return { allowed: true };
  }

  // Fallback jika salah satu menyimpan kode di kolom nama atau sebaliknya.
  if (
    (actorKode && targetNama && actorKode === targetNama) ||
    (actorNama && targetKode && actorNama === targetKode)
  ) {
    return { allowed: true };
  }

  return {
    allowed: false,
    message: 'Anda tidak memiliki akses ke data anggota dari cabang lain.',
  };
}

export type TwoStageWorkflowStatus =
  | 'menunggu'
  | 'diverifikasi_pc'
  | 'disetujui_pp'
  | 'ditolak'
  | 'dibatalkan';

/**
 * Validasi otorisasi role per tahap pada workflow 2-tahap
 * (Mutasi Cabang, Pengakhiran Keanggotaan, Perubahan Kepengurusan):
 *
 * - `disetujui_pp`: WAJIB Pengurus Pusat (PP) atau Administrator.
 * - `ditolak` dari tahap `diverifikasi_pc`: WAJIB PP/Admin (sudah di tangan Pusat).
 * - `diverifikasi_pc` / `dibatalkan` / `ditolak` dari tahap `menunggu`:
 *   PC cabang terkait (wajib cocok cakupan cabang) atau PP/Admin.
 */
export function evaluateTwoStageWorkflowActor(params: {
  user: ActorLike | null | undefined;
  actorBranch: ActorBranchInfo;
  currentStatus: string;
  targetStatus: TwoStageWorkflowStatus;
  submissionBranch: BranchTarget;
}): ScopeDecision {
  const { user, actorBranch, currentStatus, targetStatus, submissionBranch } = params;
  const isPusat = isPusatOrAdminUser(user);

  if (targetStatus === 'disetujui_pp') {
    if (!isPusat) {
      return {
        allowed: false,
        message: 'Persetujuan akhir (PP) hanya dapat dilakukan oleh Pengurus Pusat atau Administrator.',
      };
    }
    return { allowed: true };
  }

  if (targetStatus === 'ditolak' && currentStatus === 'diverifikasi_pc') {
    if (!isPusat) {
      return {
        allowed: false,
        message: 'Penolakan pada tahap verifikasi Pusat hanya dapat dilakukan oleh Pengurus Pusat atau Administrator.',
      };
    }
    return { allowed: true };
  }

  // Tahap PC (diverifikasi_pc, dibatalkan, atau ditolak saat masih menunggu):
  // PP/Admin selalu boleh; PC wajib sesuai cakupan cabangnya.
  return evaluateAnggotaCabangScope(
    {
      isPusatOrAdmin: isPusat,
      kodeCabang: actorBranch.kodeCabang,
      namaCabang: actorBranch.namaCabang,
    },
    submissionBranch,
  );
}
