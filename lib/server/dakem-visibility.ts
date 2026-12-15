/**
 * Dana Kematian — Aturan visibilitas baca & masking PII ahli waris untuk PC (M5).
 *
 * - Pusat / Administrator: dapat melihat seluruh pengajuan tanpa masking.
 * - Cabang (PC):
 *   1. Pengajuan milik cabangnya sendiri → tampil penuh (tanpa masking).
 *   2. Pengajuan berstatus `claim_status = 'tersedia'` (belum diklaim) → tampil
 *      agar dapat diklaim cabang, namun PII ahli waris (`nik_ahli_waris`,
 *      `no_hp_ahli_waris`, `alamat_ahli_waris`) disamarkan.
 *   3. Pengajuan yang sudah diklaim cabang LAIN → DITOLAK (tidak ditampilkan).
 */

import { maskAuditValue } from '@/lib/server/audit-mask';
import {
  isOwnedByActor,
  type DakemClaimActor,
  type DakemClaimAssignment,
} from '@/lib/server/dakem-claim-rules';

export const HEIR_PII_FIELDS = [
  'nik_ahli_waris',
  'no_hp_ahli_waris',
  'alamat_ahli_waris',
] as const;

export interface DakemReadDecision {
  allowed: boolean;
  maskHeirPii: boolean;
  reason?: string;
}

/**
 * Evaluasi apakah aktor boleh membaca (list/detail) pengajuan Dana Kematian
 * dan apakah PII ahli waris perlu disamarkan.
 */
export function canActorViewDakemClaim(
  claim: DakemClaimAssignment,
  actor: DakemClaimActor,
): DakemReadDecision {
  if (actor.isPusat) {
    return { allowed: true, maskHeirPii: false };
  }

  // Milik cabang aktor sendiri → akses penuh.
  if (isOwnedByActor(claim, actor)) {
    return { allowed: true, maskHeirPii: false };
  }

  // Belum diklaim cabang mana pun → boleh dilihat untuk klaim penugasan, PII disamarkan.
  if (claim.claim_status === 'tersedia') {
    return { allowed: true, maskHeirPii: true };
  }

  return {
    allowed: false,
    maskHeirPii: true,
    reason: 'Anda tidak memiliki akses ke pengajuan Dana Kematian milik cabang lain.',
  };
}

/**
 * Samarkan alamat secara aman (sisakan maks 4 karakter terakhir atau '****').
 */
function maskHeirPiiValue(value: unknown): unknown {
  if (value === null || value === undefined || value === '') {
    return value;
  }
  return maskAuditValue(String(value));
}

/**
 * Kembalikan objek klaim yang sudah disanitasi sesuai hak baca aktor.
 */
export function sanitizeDakemClaimForActor<T extends Record<string, unknown>>(
  claim: T,
  actor: DakemClaimActor,
): T {
  const decision = canActorViewDakemClaim(claim as DakemClaimAssignment, actor);
  if (!decision.maskHeirPii) {
    return claim;
  }

  const sanitized: Record<string, unknown> = { ...claim };
  for (const field of HEIR_PII_FIELDS) {
    if (field in sanitized) {
      sanitized[field] = maskHeirPiiValue(sanitized[field]);
    }
  }
  return sanitized as T;
}

/**
 * Susun ekspresi PostgREST `.or(...)` untuk membatasi hasil `GET /api/dana-kematian`
 * bagi aktor PC: hanya klaim `tersedia` ATAU milik cabangnya sendiri.
 */
export function buildPcClaimVisibilityFilter(actorCabang: {
  kode_cabang?: string | null;
  nama_cabang?: string | null;
}): string {
  const parts: string[] = ['claim_status.eq.tersedia'];

  const sanitizeVal = (v: string) => v.replace(/["\\,()]/g, '').trim();
  const kode = actorCabang.kode_cabang ? sanitizeVal(actorCabang.kode_cabang) : '';
  const nama = actorCabang.nama_cabang ? sanitizeVal(actorCabang.nama_cabang) : '';

  if (kode) {
    parts.push(`cabang_pemilik_kode.ilike."${kode}"`);
  }
  if (nama) {
    if (nama.toLowerCase() !== kode.toLowerCase()) {
      parts.push(`cabang_pemilik_kode.ilike."${nama}"`);
    }
    // Fallback untuk baris lama yang belum memiliki cabang_pemilik_kode
    parts.push(`and(cabang_pemilik_kode.is.null,cabang_asal_melapor.ilike."${nama}")`);
  }

  return parts.join(',');
}
