/**
 * Dana Kematian — Sanitizer & Allowlist payload untuk POST /api/dana-kematian (C4).
 *
 * Mencegah mass assignment dan bypass workflow state machine saat pembuatan
 * pengajuan baru:
 *  - `status_proses` dibatasi HANYA `'draft'` atau `'proses_pusat'`.
 *  - Hanya field dalam allowlist eksplisit yang disalin dari request body.
 *  - Seluruh flag verifikasi/persetujuan Pusat dipaksa `false`.
 *  - Field legacy (`kode_cabang`), kolom kepemilikan claim, dan field ranah
 *    Pusat/tahap akhir tidak pernah diterima dari client body.
 */

export const ALLOWED_INITIAL_DAKEM_STATUSES = ['draft', 'proses_pusat'] as const;
export type InitialDakemStatus = (typeof ALLOWED_INITIAL_DAKEM_STATUSES)[number];

/** Field dokumen verifikasi Pusat — wajib dipaksa `false` pada pengajuan baru. */
export const DAKEM_VERIFICATION_FLAG_FIELDS = [
  'is_validated_pp',
  'is_approved',
  'is_funds_transferred',
  'is_delivered',
  'is_reported',
  'dokumen_surat_kematian_verified',
  'dokumen_sk_pensiun_verified',
  'dokumen_surat_pernyataan_verified',
  'dokumen_kartu_keluarga_verified',
  'dokumen_ktp_ahli_waris_verified',
  'dokumen_surat_nikah_verified',
  'dokumen_surat_keterangan_verified',
  'dokumen_pendukung_verified',
  'dokumen_buku_rekening_verified',
  'dokumen_surat_kuasa_verified',
] as const;

/** Daftar field yang boleh diterima dari client saat POST /api/dana-kematian. */
export const DAKEM_CREATE_ALLOWED_FIELDS = [
  // Identitas anggota & peristiwa kematian
  'anggota_id',
  'nama_anggota',
  'status_anggota',
  'status_mps',
  'tanggal_meninggal',
  'penyebab_meninggal',
  'tanggal_lapor_keluarga',
  // Pelaporan cabang (tahap awal)
  'cabang_asal_melapor',
  'cabang_nama_pelapor',
  'cabang_nik_pelapor',
  'cabang_tanggal_awal_terima_berkas',
  'cabang_tanggal_kirim_ke_pusat',
  // Nominal & informasi ahli waris
  'besaran_dana_kematian',
  'susunan_keluarga',
  'nama_ahli_waris',
  'status_ahli_waris',
  'nik_ahli_waris',
  'no_hp_ahli_waris',
  'alamat_ahli_waris',
  'spouse_alive',
  'both_deceased',
  // Dokumen berkas pengajuan (Berkas-1 & 2)
  'file_sk_pensiun',
  'file_surat_kematian',
  'file_surat_pernyataan_ahli_waris',
  'file_kartu_keluarga',
  'file_e_ktp',
  'file_surat_nikah',
  'file_surat_keterangan',
  'file_buku_rekening',
  'file_surat_kuasa',
  'file_dokumen_pendukung',
  'document_metadata',
  // Keterangan & timeline awal
  'keterangan',
  'waktu_0',
  'waktu_1',
  'komunikasi_status',
  'komunikasi_catatan',
] as const;

const NULLABLE_TEXT_OR_DATE_FIELDS = new Set<string>([
  'anggota_id',
  'tanggal_meninggal',
  'penyebab_meninggal',
  'tanggal_lapor_keluarga',
  'cabang_nama_pelapor',
  'cabang_nik_pelapor',
  'cabang_tanggal_awal_terima_berkas',
  'cabang_tanggal_kirim_ke_pusat',
  'susunan_keluarga',
  'nama_ahli_waris',
  'status_ahli_waris',
  'nik_ahli_waris',
  'no_hp_ahli_waris',
  'alamat_ahli_waris',
  'file_sk_pensiun',
  'file_surat_kematian',
  'file_surat_pernyataan_ahli_waris',
  'file_kartu_keluarga',
  'file_e_ktp',
  'file_surat_nikah',
  'file_surat_keterangan',
  'file_buku_rekening',
  'file_surat_kuasa',
  'file_dokumen_pendukung',
  'keterangan',
  'waktu_1',
  'komunikasi_catatan',
]);

const VALID_KOMUNIKASI_STATUS = new Set(['pending', 'in_progress', 'completed', 'failed']);

export type InitialStatusValidationResult =
  | { valid: true; status: InitialDakemStatus }
  | { valid: false; error: string };

/**
 * Validasi `status_proses` pada pembuatan pengajuan baru.
 * Kosong/undefined → default `'draft'`. Hanya `'draft'` dan `'proses_pusat'` yang diizinkan.
 */
export function validateInitialDakemStatus(
  rawStatus: unknown,
): InitialStatusValidationResult {
  if (rawStatus === undefined || rawStatus === null || rawStatus === '') {
    return { valid: true, status: 'draft' };
  }
  if (
    typeof rawStatus === 'string' &&
    (ALLOWED_INITIAL_DAKEM_STATUSES as readonly string[]).includes(rawStatus)
  ) {
    return { valid: true, status: rawStatus as InitialDakemStatus };
  }
  return {
    valid: false,
    error: `Status awal pengajuan tidak valid ('${String(rawStatus)}'). Hanya 'draft' atau 'proses_pusat' yang diizinkan saat membuat pengajuan baru.`,
  };
}

export interface BuildDakemCreateServerContext {
  statusProses: InitialDakemStatus;
  cabangPengaju: string;
  kodeCabangPengaju: string | null;
  actorUserId: string;
  actorRole: 'pusat' | 'cabang';
  actorNama: string;
  nowIso: string;
}

/**
 * Bangun payload INSERT `dana_kematian` yang bersih:
 * - Tidak pernah spread `...body` secara mentah.
 * - Hanya mengambil field yang ada di `DAKEM_CREATE_ALLOWED_FIELDS`.
 * - Memaksa seluruh flag verifikasi/approval Pusat menjadi `false`.
 * - Menetapkan kepemilikan claim & metadata audit sepenuhnya dari konteks server.
 */
export function buildSanitizedDakemCreatePayload(
  rawBody: Record<string, unknown>,
  ctx: BuildDakemCreateServerContext,
): Record<string, unknown> {
  const payload: Record<string, unknown> = {};

  for (const field of DAKEM_CREATE_ALLOWED_FIELDS) {
    if (!(field in rawBody) || rawBody[field] === undefined) {
      continue;
    }
    const value = rawBody[field];

    if (field === 'document_metadata') {
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        payload[field] = value;
      } else if (value === null) {
        payload[field] = null;
      }
      continue;
    }

    if (field === 'komunikasi_status') {
      if (typeof value === 'string' && VALID_KOMUNIKASI_STATUS.has(value)) {
        payload[field] = value;
      }
      continue;
    }

    if (field === 'spouse_alive' || field === 'both_deceased') {
      if (typeof value === 'boolean' || value === null) {
        payload[field] = value;
      }
      continue;
    }

    if (field === 'besaran_dana_kematian') {
      if (value === '' || value === null) {
        payload[field] = null;
      } else if (typeof value === 'number' && Number.isFinite(value)) {
        payload[field] = value;
      } else if (typeof value === 'string' && value.trim() !== '') {
        const parsedNum = Number(value);
        payload[field] = Number.isFinite(parsedNum) ? parsedNum : null;
      }
      continue;
    }

    if (NULLABLE_TEXT_OR_DATE_FIELDS.has(field)) {
      payload[field] = value === '' ? null : value;
      continue;
    }

    payload[field] = value;
  }

  // Pastikan field opsional nullable yang tidak dikirim tetap eksplisit null bila relevan.
  payload.cabang_asal_melapor =
    ctx.cabangPengaju || (typeof rawBody.cabang_asal_melapor === 'string' ? rawBody.cabang_asal_melapor : '');
  payload.status_proses = ctx.statusProses;

  // Paksa seluruh flag verifikasi/persetujuan Pusat menjadi false (anti-spoofing).
  for (const flag of DAKEM_VERIFICATION_FLAG_FIELDS) {
    payload[flag] = false;
  }

  // Penugasan & kepemilikan selalu ditentukan server-side.
  payload.claim_status = 'diklaim';
  payload.cabang_pemilik_kode = ctx.kodeCabangPengaju;
  payload.diklaim_oleh = ctx.actorUserId;
  payload.diklaim_pada = ctx.nowIso;

  // Timeline awal.
  payload.waktu_0 =
    typeof rawBody.waktu_0 === 'string' && rawBody.waktu_0.trim()
      ? rawBody.waktu_0
      : ctx.nowIso;
  if (ctx.statusProses === 'proses_pusat') {
    payload.waktu_2 = ctx.nowIso;
  }

  // Audit konteks trigger riwayat_proses_dakem.
  payload.data_perubahan = {
    actor_id: ctx.actorUserId,
    actor_role: ctx.actorRole,
    actor_nama: ctx.actorNama,
    actor_cabang: ctx.cabangPengaju || null,
    catatan: 'Pembuatan pengajuan baru',
  };

  return payload;
}
