/**
 * Dana Kematian — Explicit allowlist mapping `documentVerifications` (M4).
 *
 * Mencegah konversi string mekanis (`file_*` → `dokumen_*_verified`) yang
 * menghasilkan nama kolom tak valid di DB (seperti `file_e_ktp` →
 * `dokumen_e_ktp_verified`, padahal kolom aktual adalah
 * `dokumen_ktp_ahli_waris_verified`) serta menolak key asing sebelum query DB.
 */

export const DAKEM_DOC_VERIFICATION_COLUMN_MAP: Readonly<Record<string, string>> = {
  // Key file_* dari form / panel verifikasi PP
  file_surat_kematian: 'dokumen_surat_kematian_verified',
  file_sk_pensiun: 'dokumen_sk_pensiun_verified',
  file_surat_pernyataan_ahli_waris: 'dokumen_surat_pernyataan_verified',
  file_kartu_keluarga: 'dokumen_kartu_keluarga_verified',
  file_e_ktp: 'dokumen_ktp_ahli_waris_verified',
  file_surat_nikah: 'dokumen_surat_nikah_verified',
  file_surat_keterangan: 'dokumen_surat_keterangan_verified',
  file_dokumen_pendukung: 'dokumen_pendukung_verified',
  file_buku_rekening: 'dokumen_buku_rekening_verified',
  file_surat_kuasa: 'dokumen_surat_kuasa_verified',

  // Juga menerima nama kolom target secara langsung (kompatibilitas)
  dokumen_surat_kematian_verified: 'dokumen_surat_kematian_verified',
  dokumen_sk_pensiun_verified: 'dokumen_sk_pensiun_verified',
  dokumen_surat_pernyataan_verified: 'dokumen_surat_pernyataan_verified',
  dokumen_kartu_keluarga_verified: 'dokumen_kartu_keluarga_verified',
  dokumen_ktp_ahli_waris_verified: 'dokumen_ktp_ahli_waris_verified',
  dokumen_surat_nikah_verified: 'dokumen_surat_nikah_verified',
  dokumen_surat_keterangan_verified: 'dokumen_surat_keterangan_verified',
  dokumen_pendukung_verified: 'dokumen_pendukung_verified',
  dokumen_buku_rekening_verified: 'dokumen_buku_rekening_verified',
  dokumen_surat_kuasa_verified: 'dokumen_surat_kuasa_verified',
};

export type DocumentVerificationMapResult =
  | { valid: true; columns: Record<string, boolean> }
  | { valid: false; invalidKeys: string[]; error: string };

/**
 * Validasi dan petakan `body.documentVerifications` ke kolom DB yang sah.
 * Menolak setiap key di luar allowlist agar tidak memicu PostgreSQL error 42703.
 */
export function mapDocumentVerifications(
  raw: unknown,
): DocumentVerificationMapResult {
  if (raw === undefined || raw === null) {
    return { valid: true, columns: {} };
  }
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      valid: false,
      invalidKeys: [],
      error: 'Format documentVerifications harus berupa objek.',
    };
  }

  const columns: Record<string, boolean> = {};
  const invalidKeys: string[] = [];

  for (const [key, entry] of Object.entries(raw as Record<string, unknown>)) {
    const targetColumn = DAKEM_DOC_VERIFICATION_COLUMN_MAP[key];
    if (!targetColumn) {
      invalidKeys.push(key);
      continue;
    }

    if (typeof entry === 'boolean') {
      columns[targetColumn] = entry;
    } else if (
      entry &&
      typeof entry === 'object' &&
      typeof (entry as { verified?: unknown }).verified === 'boolean'
    ) {
      columns[targetColumn] = (entry as { verified: boolean }).verified;
    }
  }

  if (invalidKeys.length > 0) {
    return {
      valid: false,
      invalidKeys,
      error: `Key verifikasi dokumen tidak dikenal: ${invalidKeys.join(', ')}.`,
    };
  }

  return { valid: true, columns };
}
