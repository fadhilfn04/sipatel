import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Database types based on our migration
export type KategoriAnggotaEnum = 'biasa' | 'luar_biasa' | 'kehormatan' | 'bukan_anggota';
export type StatusAnggotaEnum = 'pegawai' | 'istri' | 'suami' | 'anak' | 'meninggal';
export type StatusMpsEnum = 'mps' | 'non_mps';
export type StatusIuranEnum = 'iuran' | 'tidak_iuran';
export type JenisKelaminEnum = 'laki_laki' | 'perempuan';
export type SkPensiunEnum = 'ada' | 'tidak_ada';
export type StatusPerkawinanEnum = 'belum_kawin' | 'kawin' | 'cerai_hidup' | 'cerai_mati';
export type AgamaEnum = 'islam' | 'kristen' | 'katolik' | 'hindu' | 'buddha' | 'konghucu';
export type GolonganDarahEnum = 'A' | 'B' | 'AB' | 'O';
export type StatusKeanggotaanEnum = 'aktif' | 'non_aktif' | 'berhenti';

// Wilayah tables
export interface Province {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface Regency {
  id: string;
  province_id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface District {
  id: string;
  regency_id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface Village {
  id: string;
  district_id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface Anggota {
  id: string;
  user_id: string | null;
  nik: string;
  nama_anggota: string;
  kategori_anggota: KategoriAnggotaEnum;
  status_anggota: StatusAnggotaEnum;
  status_mps: StatusMpsEnum;
  status_iuran: StatusIuranEnum;
  status_kepesertaan: string | null;
  status_keanggotaan?: StatusKeanggotaanEnum;
  nama_cabang: string;
  kode_cabang: string | null;
  posisi_kepengurusan: string;
  cabang_kelas: string | null;
  cabang_area_regional: string | null;
  cabang_area_witel: string | null;
  pasutri: string | null;
  status_perkawinan: StatusPerkawinanEnum | null;
  sk_pensiun: SkPensiunEnum | null;
  nomor_sk_pensiun: string | null;
  alamat: string | null;
  rt: string | null;
  rw: string | null;
  kelurahan: string | null;
  kecamatan: string | null;
  kota: string | null;
  provinsi: string | null;
  kode_pos: string | null;
  nomor_handphone: string | null;
  nomor_telepon: string | null;
  email: string | null;
  sosial_media: string | null;
  e_ktp: string | null;
  kartu_keluarga: string | null;
  npwp: string | null;
  tempat_lahir: string | null;
  tanggal_lahir: string | null;
  jenis_kelamin: JenisKelaminEnum | null;
  agama: AgamaEnum | null;
  golongan_darah: GolonganDarahEnum | null;
  besaran_iuran: number | null;
  form_kesediaan_iuran: boolean | null;
  nama_bank: string | null;
  norek_bank: string | null;
  nama_pemilik_rekening?: string | null;
  kategori_bantuan: string | null;
  tanggal_terima_bantuan: string | null;
  gambar_kondisi_tempat_tinggal: string | null;
  alasan_mutasi: string | null;
  tanggal_mutasi: string | null;
  cabang_pengajuan_mutasi: string | null;
  pusat_pengesahan_mutasi: string | null;
  status_bpjs: boolean | null;
  bpjs_kelas: string | null;
  bpjs_insentif: boolean | null;
  kategori_datul: string | null;
  media_datul: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface CreateAnggotaInput {
  nik: string;
  nama_anggota: string;
  kategori_anggota: KategoriAnggotaEnum;
  status_anggota: StatusAnggotaEnum;
  status_mps: StatusMpsEnum;
  status_iuran: StatusIuranEnum;
  nama_cabang: string;
  kode_cabang?: string;
  posisi_kepengurusan: string;
  status_kepesertaan?: string;
  cabang_kelas?: string;
  cabang_area_regional?: string;
  cabang_area_witel?: string;
  pasutri?: string;
  status_perkawinan?: StatusPerkawinanEnum;
  sk_pensiun?: SkPensiunEnum;
  nomor_sk_pensiun?: string;
  alamat?: string;
  rt?: string;
  rw?: string;
  kelurahan?: string;
  kecamatan?: string;
  kota?: string;
  provinsi?: string;
  kode_pos?: string;
  nomor_handphone?: string;
  nomor_telepon?: string;
  email?: string;
  sosial_media?: string;
  e_ktp?: string;
  kartu_keluarga?: string;
  npwp?: string;
  tempat_lahir?: string;
  tanggal_lahir?: string;
  jenis_kelamin?: JenisKelaminEnum;
  agama?: AgamaEnum;
  golongan_darah?: GolonganDarahEnum;
  besaran_iuran?: number;
  form_kesediaan_iuran?: boolean;
  nama_bank?: string;
  norek_bank?: string;
  nama_pemilik_rekening?: string;
  kategori_bantuan?: string;
  tanggal_terima_bantuan?: string;
  gambar_kondisi_tempat_tinggal?: string;
  alasan_mutasi?: string;
  tanggal_mutasi?: string;
  cabang_pengajuan_mutasi?: string;
  pusat_pengesahan_mutasi?: string;
  status_bpjs?: boolean;
  bpjs_kelas?: string;
  bpjs_insentif?: boolean;
  kategori_datul?: string;
  media_datul?: string;
}

export interface UpdateAnggotaInput extends Partial<CreateAnggotaInput> {}

// Master Cabang types
export interface MasterCabang {
  id: string;
  kode_cabang: string;
  nama_cabang: string;
  kelas_cabang: string | null;
  area_regional: string | null;
  area_witel: string | null;
  regional_id: string | null;
  witel_id: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  updated_by: string | null;
}

export interface CreateMasterCabangInput {
  kode_cabang: string;
  nama_cabang: string;
  kelas_cabang?: string;
  area_regional?: string;
  area_witel?: string;
  regional_id?: string;
  witel_id?: string;
  is_active?: boolean;
}

export interface UpdateMasterCabangInput extends Partial<CreateMasterCabangInput> {}

export interface AnggotaFilter {
  search?: string;
  kategori_anggota?: KategoriAnggotaEnum;
  status_anggota?: StatusAnggotaEnum;
  status_mps?: StatusMpsEnum;
  status_iuran?: StatusIuranEnum;
  nama_cabang?: string;
  page?: number;
  limit?: number;
}

// Death benefits types
export type StatusAhliWarisEnum = 'istri' | 'suami' | 'anak' | 'keluarga';
// draft / batal / terima_ahli_waris / laporan added by migration 023 —
// labels & flow: see lib/workflow/dana-kematian-status.ts
export type StatusProsesDakemEnum = 'draft' | 'dilaporkan' | 'verifikasi_cabang' | 'pending_dokumen' | 'proses_pusat' | 'revisi_pusat' | 'verified' | 'batal' | 'penyaluran' | 'terima_ahli_waris' | 'laporan' | 'selesai' | 'ditolak';

export interface DanaKematian {
  id: string;
  anggota_id: string | null;
  nama_anggota: string;
  status_anggota: StatusAnggotaEnum;
  status_mps: StatusMpsEnum;
  tanggal_meninggal: string;
  penyebab_meninggal: string | null;
  tanggal_lapor_keluarga: string | null;
  cabang_asal_melapor: string;
  cabang_nama_pelapor: string | null;
  cabang_nik_pelapor: string | null;
  cabang_tanggal_awal_terima_berkas: string | null;
  cabang_tanggal_kirim_ke_pusat: string | null;
  pusat_tanggal_awal_terima: string | null;
  pusat_tanggal_validasi: string | null;
  pusat_tanggal_selesai: string | null;
  besaran_dana_kematian: number;
  cabang_tanggal_serah_ke_ahli_waris: string | null;
  cabang_tanggal_lapor_ke_pusat: string | null;
  susunan_keluarga: string | null;
  nama_ahli_waris: string;
  status_ahli_waris: StatusAhliWarisEnum;

  // Main documents
  file_sk_pensiun: string | null;
  file_surat_kematian: string | null;
  file_surat_pernyataan_ahli_waris: string | null;
  file_kartu_keluarga: string | null;
  file_e_ktp: string | null;
  file_surat_nikah: string | null;
  file_surat_keterangan: string | null;

  // Additional documents
  file_buku_rekening: string | null;
  file_surat_kuasa: string | null;

  // Reporting documents (Berkas-3 to Berkas-7)
  file_berita_acara: string | null;
  file_laporan_keuangan: string | null;
  file_laporan_feedback: string | null;
  file_bukti_penyerahan: string | null;
  file_dokumen_pendukung: string | null;

  // Timeline fields (Waktu-0 to Waktu-7)
  waktu_0: string | null;
  waktu_1: string | null;
  waktu_2: string | null;
  waktu_3: string | null;
  waktu_4: string | null;
  waktu_5: string | null;
  waktu_6: string | null;
  waktu_7: string | null;

  // Additional tracking fields
  tanggal_transfer_dana: string | null;
  tanggal_laporan_lengkap: string | null;
  tanggal_penyaluran_actual: string | null;

  // Communication tracking (Phase B: Active Validation)
  komunikasi_status: 'pending' | 'in_progress' | 'completed' | 'failed';
  komunikasi_catatan: string | null;
  komunikasi_terakhir: string | null;

  // Document validation flags
  dokumen_surat_kematian_verified: boolean;
  dokumen_sk_pensiun_verified: boolean;
  dokumen_surat_pernyataan_verified: boolean;
  dokumen_kartu_keluarga_verified: boolean;
  dokumen_ktp_ahli_waris_verified: boolean;
  dokumen_surat_nikah_verified: boolean;
  dokumen_surat_keterangan_verified: boolean;
  dokumen_pendukung_verified: boolean;
  dokumen_buku_rekening_verified: boolean;
  dokumen_surat_kuasa_verified: boolean;

  // Validation flags
  is_validated_pc: boolean;
  is_validated_pp: boolean;
  is_approved: boolean;
  is_funds_transferred: boolean;
  is_delivered: boolean;
  is_reported: boolean;

  // Rejection handling
  rejection_reason: string | null;
  rejection_category: 'document' | 'eligibility' | 'fraud' | 'timeout' | 'other' | null;
  can_resubmit: boolean;
  resubmission_deadline: string | null;

  // Performance tracking
  total_processing_days: number | null;
  overdue_days: number | null;
  sla_status: 'on_track' | 'at_risk' | 'overdue';

  // Additional delivery and financial details
  metode_penyaluran_actual: 'cash' | 'transfer' | null;
  penerima_dana: string | null;
  cabang_petugas_penyerah: string | null;

  // Heir contact information
  nik_ahli_waris: string | null;
  no_hp_ahli_waris: string | null;
  alamat_ahli_waris: string | null;

  // Document metadata and conditional flags
  document_metadata: Record<string, any> | null;
  spouse_alive: boolean | null;
  both_deceased: boolean | null;

  // Claim / assignment (migration 027)
  claim_status: 'tersedia' | 'diklaim';
  cabang_pemilik_kode: string | null;
  diklaim_oleh: string | null;
  diklaim_pada: string | null;

  status_proses: StatusProsesDakemEnum;
  keterangan: string | null;
  data_perubahan: Record<string, any> | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface CreateDanaKematianInput {
  anggota_id?: string;
  nama_anggota: string;
  status_anggota: StatusAnggotaEnum;
  status_mps: StatusMpsEnum;
  tanggal_meninggal: string;
  penyebab_meninggal?: string;
  tanggal_lapor_keluarga?: string;
  cabang_asal_melapor: string;
  cabang_nama_pelapor?: string;
  cabang_nik_pelapor?: string;
  cabang_tanggal_awal_terima_berkas?: string;
  cabang_tanggal_kirim_ke_pusat?: string;
  pusat_tanggal_awal_terima?: string;
  pusat_tanggal_validasi?: string;
  pusat_tanggal_selesai?: string;
  besaran_dana_kematian: number;
  cabang_tanggal_serah_ke_ahli_waris?: string;
  cabang_tanggal_lapor_ke_pusat?: string;
  susunan_keluarga?: string;
  nama_ahli_waris: string;
  status_ahli_waris: StatusAhliWarisEnum;

  // Main documents
  file_sk_pensiun?: string;
  file_surat_kematian?: string;
  file_surat_pernyataan_ahli_waris?: string;
  file_kartu_keluarga?: string;
  file_e_ktp?: string;
  file_surat_nikah?: string;
  file_surat_keterangan?: string;

  // Additional documents
  file_buku_rekening?: string;
  file_surat_kuasa?: string;

  // Reporting documents
  file_berita_acara?: string;
  file_laporan_keuangan?: string;
  file_laporan_feedback?: string;
  file_bukti_penyerahan?: string;
  file_dokumen_pendukung?: string;

  // Timeline fields
  waktu_0?: string;
  waktu_1?: string;
  waktu_2?: string;
  waktu_3?: string;
  waktu_4?: string;
  waktu_5?: string;
  waktu_6?: string;
  waktu_7?: string;

  // Additional tracking
  tanggal_transfer_dana?: string;
  tanggal_laporan_lengkap?: string;
  tanggal_penyaluran_actual?: string;

  // Communication tracking
  komunikasi_status?: 'pending' | 'in_progress' | 'completed' | 'failed';
  komunikasi_catatan?: string;
  komunikasi_terakhir?: string;

  // Document validation flags
  dokumen_surat_kematian_verified?: boolean;
  dokumen_sk_pensiun_verified?: boolean;
  dokumen_surat_pernyataan_verified?: boolean;
  dokumen_kartu_keluarga_verified?: boolean;
  dokumen_ktp_ahli_waris_verified?: boolean;
  dokumen_surat_nikah_verified?: boolean;
  dokumen_surat_keterangan_verified?: boolean;
  dokumen_pendukung_verified?: boolean;
  dokumen_buku_rekening_verified?: boolean;
  dokumen_surat_kuasa_verified?: boolean;

  // Validation flags
  is_validated_pc?: boolean;
  is_validated_pp?: boolean;
  is_approved?: boolean;
  is_funds_transferred?: boolean;
  is_delivered?: boolean;
  is_reported?: boolean;

  // Rejection handling
  rejection_reason?: string;
  rejection_category?: 'document' | 'eligibility' | 'fraud' | 'timeout' | 'other';
  can_resubmit?: boolean;
  resubmission_deadline?: string;

  // Performance tracking
  total_processing_days?: number;
  overdue_days?: number;
  sla_status?: 'on_track' | 'at_risk' | 'overdue';

  // Additional details
  metode_penyaluran_actual?: 'cash' | 'transfer';
  penerima_dana?: string;
  cabang_petugas_penyerah?: string;

  // Heir contact information
  nik_ahli_waris?: string;
  no_hp_ahli_waris?: string;
  alamat_ahli_waris?: string;

  // Document metadata and conditional flags
  document_metadata?: Record<string, any>;
  spouse_alive?: boolean;
  both_deceased?: boolean;

  status_proses?: StatusProsesDakemEnum;
  keterangan?: string;
}

export interface UpdateDanaKematianInput extends Partial<CreateDanaKematianInput> {}

export interface DanaKematianFilter {
  search?: string;
  status_proses?: StatusProsesDakemEnum;
  tanggal_meninggal_from?: string;
  tanggal_meninggal_to?: string;
  page?: number;
  limit?: number;
}

// =========================================================
// Entry Data Meninggal Dunia (anggota_kematian — migration 031)
// =========================================================

/**
 * Fakta kematian anggota (single source of truth level anggota).
 * Modul Dana Kematian menyimpan snapshot per pengajuan di tabel dana_kematian;
 * entry ini TIDAK membuat baris dana_kematian.
 */
export interface AnggotaKematian {
  id: string;
  anggota_id: string;
  tanggal_meninggal: string;
  file_surat_kematian: string | null;
  metadata: Record<string, any> | null;
  dicatat_oleh: string | null;
  dicatat_pada: string;
  updated_at: string;
  deleted_at: string | null;
}

/** anggota_kematian dengan relasi anggota (GET list/detail). */
export interface AnggotaKematianWithAnggota extends AnggotaKematian {
  anggota: Pick<
    Anggota,
    | 'id'
    | 'nik'
    | 'nama_anggota'
    | 'nama_cabang'
    | 'kode_cabang'
    | 'kategori_anggota'
    | 'status_anggota'
    | 'status_mps'
  > | null;
}

export interface CreateAnggotaKematianInput {
  anggota_id: string;
  tanggal_meninggal: string;
  file_surat_kematian?: string | null;
}

export interface UpdateAnggotaKematianInput {
  tanggal_meninggal?: string;
  file_surat_kematian?: string | null;
}

export interface AnggotaKematianFilter {
  search?: string;
  page?: number;
  limit?: number;
}

// Laporan Periode Dakem types
export interface LaporanPeriodeDakem {
  id: string;
  periode: string;           // 'YYYY-MM'
  periode_label: string;     // 'Januari 2025'
  cabang: string;
  file_laporan: string | null;
  catatan: string | null;
  jumlah_klaim: number;
  total_dana: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateLaporanPeriodeDakemInput {
  periode: string;
  periode_label: string;
  cabang: string;
  file_laporan?: string;
  catatan?: string;
  jumlah_klaim: number;
  total_dana: number;
  created_by?: string;
}

// Social assistance types
export type StatusPengajuanSosial = 'Pending' | 'Dalam Review' | 'Disetujui' | 'Ditolak' | 'Disalurkan' | 'Selesai';
export type JenisBantuan = 'Medis' | 'Pendidikan' | 'Bencana Alam' | 'Kematian Keluarga' | 'Jaminan Sosial' | 'Lainnya';
export type StatusPenyaluran = 'Belum Disalurkan' | 'Dalam Proses' | 'Sudah Disalurkan';

export interface DanaSosial {
  id: string;
  anggota_id: string | null;
  nama_pemohon: string;
  nikap_pemohon: string | null;
  hubungan_pemohon: string;
  no_telepon: string;
  jenis_bantuan: JenisBantuan;
  alasan_pengajuan: string;
  jumlah_diajukan: number;
  jumlah_disetujui: number;
  status_pengajuan: StatusPengajuanSosial;
  catatan_review: string | null;
  disetujui_oleh: string | null;
  tanggal_disetujui: string | null;
  status_penyaluran: StatusPenyaluran;
  tanggal_penyaluran: string | null;
  metode_penyaluran: string | null;
  nama_penerima_dana: string | null;
  rekening_tujuan: string | null;
  bukti_penyaluran: string | null;
  dokumen_pendukung: string[] | null;
  diverifikasi_oleh: string | null;
  tanggal_verifikasi: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface CreateDanaSosialInput {
  anggota_id?: string;
  nama_pemohon: string;
  nikap_pemohon?: string;
  hubungan_pemohon: string;
  no_telepon: string;
  jenis_bantuan: JenisBantuan;
  alasan_pengajuan: string;
  jumlah_diajukan: number;
  status_pengajuan?: StatusPengajuanSosial;
  catatan_review?: string;
  status_penyaluran?: StatusPenyaluran;
  metode_penyaluran?: string;
  nama_penerima_dana?: string;
  rekening_tujuan?: string;
  dokumen_pendukung?: string[];
}

export interface UpdateDanaSosialInput extends Partial<CreateDanaSosialInput> {
  jumlah_disetujui?: number;
  disetujui_oleh?: string;
  tanggal_disetujui?: string;
  tanggal_penyaluran?: string;
  bukti_penyaluran?: string;
  diverifikasi_oleh?: string;
  tanggal_verifikasi?: string;
}

export interface DanaSosialFilter {
  search?: string;
  jenis_bantuan?: JenisBantuan | 'all';
  status_pengajuan?: StatusPengajuanSosial | 'all';
  status_penyaluran?: StatusPenyaluran | 'all';
  tanggal_pengajuan_from?: string;
  tanggal_pengajuan_to?: string;
  page?: number;
  limit?: number;
}

// Mutasi Cabang types
export type MutasiCabangStatus =
  | 'menunggu'
  | 'diverifikasi_pc'
  | 'disetujui_pp'
  | 'ditolak'
  | 'dibatalkan';

export interface PengajuanMutasiCabang {
  id: string;
  anggota_id: string;
  diajukan_oleh: string;
  nik: string | null;
  nama_anggota: string | null;
  cabang_asal: string | null;
  kode_cabang_asal: string | null;
  cabang_tujuan: string | null;
  kode_cabang_tujuan: string | null;
  tanggal_mulai_mutasi: string;
  nomor_dokumen_mutasi: string;
  tanggal_dokumen_mutasi: string;
  status: MutasiCabangStatus;
  catatan_pengaju: string | null;
  diverifikasi_oleh: string | null;
  diverifikasi_pada: string | null;
  catatan_verifikasi: string | null;
  diputuskan_oleh: string | null;
  diputuskan_pada: string | null;
  alasan_keputusan: string | null;
  created_at: string;
  updated_at: string;
}

/** Opsi cabang tujuan mutasi (dari master cabang / data anggota). */
export interface MutasiCabangOption {
  kode_cabang: string | null;
  nama_cabang: string;
}

/**
 * Input pengajuan mutasi cabang (fitur pengurus/admin).
 * `anggota_id` dipilih dari daftar NIK; `cabang_tujuan` dipilih dari opsi cabang.
 */
export interface CreatePengajuanMutasiCabangInput {
  anggota_id: string;
  cabang_tujuan: string;
  kode_cabang_tujuan?: string | null;
  tanggal_mulai_mutasi: string;
  nomor_dokumen_mutasi: string;
  tanggal_dokumen_mutasi: string;
}

export interface UpdateMutasiCabangStatusInput {
  status: MutasiCabangStatus;
  catatan?: string;
}

// Pengakhiran Keanggotaan types (pengakhiran_keanggotaan — migration 032)
export type PengakhiranStatus =
  | 'menunggu'
  | 'diverifikasi_pc'
  | 'disetujui_pp'
  | 'ditolak'
  | 'dibatalkan';

export type AlasanPengakhiranEnum = 'mengundurkan_diri' | 'diberhentikan' | 'lainnya';

export interface PengakhiranKeanggotaan {
  id: string;
  anggota_id: string;
  diajukan_oleh: string;
  nik: string | null;
  nama_anggota: string | null;
  nama_cabang: string | null;
  kode_cabang: string | null;
  alasan: AlasanPengakhiranEnum;
  keterangan_alasan: string | null;
  tanggal_efektif_berhenti: string;
  nomor_dokumen: string;
  tanggal_dokumen: string;
  keterangan: string | null;
  file_dokumen_pendukung: string | null;
  metadata: Record<string, any> | null;
  status: PengakhiranStatus;
  catatan_pengaju: string | null;
  diverifikasi_oleh: string | null;
  diverifikasi_pada: string | null;
  catatan_verifikasi: string | null;
  diputuskan_oleh: string | null;
  diputuskan_pada: string | null;
  alasan_keputusan: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

/** pengakhiran_keanggotaan dengan relasi anggota (GET list/detail). */
export interface PengakhiranKeanggotaanWithAnggota extends PengakhiranKeanggotaan {
  anggota: Pick<
    Anggota,
    | 'id'
    | 'nik'
    | 'nama_anggota'
    | 'nama_cabang'
    | 'kode_cabang'
    | 'kategori_anggota'
    | 'status_anggota'
    | 'status_keanggotaan'
    | 'status_mps'
  > | null;
}

export interface CreatePengakhiranKeanggotaanInput {
  anggota_id: string;
  alasan: AlasanPengakhiranEnum;
  keterangan_alasan?: string | null;
  tanggal_efektif_berhenti: string;
  nomor_dokumen: string;
  tanggal_dokumen: string;
  keterangan?: string | null;
  file_dokumen_pendukung?: string | null;
  catatan_pengaju?: string | null;
}

export interface UpdatePengakhiranKeanggotaanStatusInput {
  status: PengakhiranStatus;
  catatan?: string;
}

export interface PengakhiranKeanggotaanFilter {
  search?: string;
  status?: string;
  page?: number;
  limit?: number;
}

// Kepengurusan types (anggota_kepengurusan — migration 033)
export type KepengurusanStatus =
  | 'menunggu'
  | 'diverifikasi_pc'
  | 'disetujui_pp'
  | 'ditolak'
  | 'dibatalkan';

export type KepengurusanJenis = 'angkat' | 'pindah' | 'berhentikan';

/** Alasan pemberhentian pengurus (migration 034) — relevan untuk jenis 'berhentikan'. */
export type AlasanPemberhentianEnum =
  | 'habis_masa_jabatan'
  | 'mengundurkan_diri'
  | 'diberhentikan'
  | 'lainnya';

export interface AnggotaKepengurusan {
  id: string;
  anggota_id: string;
  diajukan_oleh: string;
  nik: string | null;
  nama_anggota: string | null;
  nama_cabang: string | null;
  kode_cabang: string | null;
  jenis: KepengurusanJenis;
  jabatan: string;
  jabatan_sebelumnya: string | null;
  periode: string | null;
  tanggal_mulai: string;
  tanggal_selesai: string | null;
  nomor_sk: string;
  tanggal_sk: string;
  file_sk: string | null;
  keterangan: string | null;
  alasan_pemberhentian: AlasanPemberhentianEnum | null;
  keterangan_alasan: string | null;
  metadata: Record<string, any> | null;
  status: KepengurusanStatus;
  catatan_pengaju: string | null;
  diverifikasi_oleh: string | null;
  diverifikasi_pada: string | null;
  catatan_verifikasi: string | null;
  diputuskan_oleh: string | null;
  diputuskan_pada: string | null;
  alasan_keputusan: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

/** anggota_kepengurusan dengan relasi anggota (GET list/detail). */
export interface AnggotaKepengurusanWithAnggota extends AnggotaKepengurusan {
  anggota: Pick<
    Anggota,
    | 'id'
    | 'nik'
    | 'nama_anggota'
    | 'nama_cabang'
    | 'kode_cabang'
    | 'status_anggota'
    | 'status_keanggotaan'
    | 'posisi_kepengurusan'
  > | null;
}

export interface CreateKepengurusanInput {
  anggota_id: string;
  jenis: KepengurusanJenis;
  jabatan: string;
  periode?: string | null;
  tanggal_mulai: string;
  tanggal_selesai?: string | null;
  nomor_sk: string;
  tanggal_sk: string;
  file_sk?: string | null;
  keterangan?: string | null;
  catatan_pengaju?: string | null;
  alasan_pemberhentian?: AlasanPemberhentianEnum | null;
  keterangan_alasan?: string | null;
}

export interface UpdateKepengurusanStatusInput {
  status: KepengurusanStatus;
  catatan?: string;
}

// Contribution payment types
export type StatusPembayaranEnum = 'pending' | 'paid' | 'failed';
export type TipeSumbanganEnum = 'sumbangan_bulanan' | 'sumbangan_kematian' | 'sumbangan_khusus' | 'sumbangan_investasi' | 'sumbangan_lainnya';

export interface PembayaranSumbangan {
  id: string;
  anggota_id: string | null;
  nama_anggota: string;
  nik: string | null;
  tanggal_transaksi: string;
  jumlah_pembayaran: number;
  tipe_sumbangan: TipeSumbanganEnum;
  status_pembayaran: StatusPembayaranEnum;
  nomor_referensi: string | null;
  keterangan_pembayaran: string | null;
  metode_pembayaran: string | null;
  bukti_pembayaran: string | null;
  tanggal_verifikasi: string | null;
  diverifikasi_oleh: string | null;
  catatan_verifikasi: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface CreatePembayaranSumbanganInput {
  anggota_id?: string;
  nama_anggota: string;
  nik?: string;
  tanggal_transaksi: string;
  jumlah_pembayaran: number;
  tipe_sumbangan: TipeSumbanganEnum;
  status_pembayaran?: StatusPembayaranEnum;
  nomor_referensi?: string;
  keterangan_pembayaran?: string;
  metode_pembayaran?: string;
  bukti_pembayaran?: string;
  tanggal_verifikasi?: string;
  diverifikasi_oleh?: string;
  catatan_verifikasi?: string;
}

export interface UpdatePembayaranSumbanganInput extends Partial<CreatePembayaranSumbanganInput> {}

export interface PembayaranSumbanganFilter {
  search?: string;
  status_pembayaran?: StatusPembayaranEnum;
  tipe_sumbangan?: TipeSumbanganEnum;
  tanggal_transaksi_from?: string;
  tanggal_transaksi_to?: string;
  page?: number;
  limit?: number;
}

// Cash flow types
export type JenisTransaksiEnum = 'masuk' | 'keluar';
export type KategoriTransaksiEnum = 'sumbangan_anggota' | 'dana_kematian' | 'dana_sosial' | 'iuran_bulanan' | 'pendapatan_investasi' | 'pendapatan_jasa' | 'pendapatan_lainnya' | 'klaim_kematian' | 'bantuan_sosial' | 'operasional' | 'gaji_dan_tunjangan' | 'biaya_administrasi' | 'biaya_pemasaran' | 'penyusutan' | 'pengeluaran_lainnya';

export interface ArusKas {
  id: string;
  tanggal_transaksi: string;
  jenis_transaksi: JenisTransaksiEnum;
  kategori_transaksi: KategoriTransaksiEnum;
  jumlah_transaksi: number;
  deskripsi: string;
  nomor_referensi: string | null;
  anggota_id: string | null;
  dana_kematian_id: string | null;
  dana_sosial_id: string | null;
  pembayaran_sumbangan_id: string | null;
  saldo_awal: number | null;
  saldo_akhir: number | null;
  metode_pembayaran: string | null;
  akun_bank: string | null;
  bukti_transaksi: string | null;
  catatan: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface CreateArusKasInput {
  tanggal_transaksi: string;
  jenis_transaksi: JenisTransaksiEnum;
  kategori_transaksi: KategoriTransaksiEnum;
  jumlah_transaksi: number;
  deskripsi: string;
  nomor_referensi?: string;
  anggota_id?: string;
  dana_kematian_id?: string;
  dana_sosial_id?: string;
  pembayaran_sumbangan_id?: string;
  saldo_awal?: number;
  saldo_akhir?: number;
  metode_pembayaran?: string;
  akun_bank?: string;
  bukti_transaksi?: string;
  catatan?: string;
}

export interface UpdateArusKasInput extends Partial<CreateArusKasInput> {}

export interface ArusKasFilter {
  search?: string;
  jenis_transaksi?: JenisTransaksiEnum;
  kategori_transaksi?: KategoriTransaksiEnum;
  tanggal_transaksi_from?: string;
  tanggal_transaksi_to?: string;
  page?: number;
  limit?: number;
}

// Period report types
export type TipeLaporanEnum = 'harian' | 'bulanan' | 'tahunan';
export type StatusLaporanEnum = 'draft' | 'generated' | 'verified' | 'approved';

export interface LaporanPeriode {
  id: string;
  tipe_laporan: TipeLaporanEnum;
  tanggal_mulai: string;
  tanggal_selesai: string;
  total_pendapatan: number;
  sumbangan_anggota: number;
  dana_kematian: number;
  dana_sosial: number;
  pendapatan_investasi: number;
  pendapatan_jasa: number;
  pendapatan_lainnya: number;
  total_pengeluaran: number;
  klaim_kematian: number;
  bantuan_sosial: number;
  operasional: number;
  gaji_dan_tunjangan: number;
  biaya_administrasi: number;
  biaya_pemasaran: number;
  penyusutan: number;
  pengeluaran_lainnya: number;
  laba_bersih: number;
  marjin_laba: number | null;
  kas_masuk: number;
  kas_keluar: number;
  arus_kas_bersih: number;
  total_aset: number;
  total_kewajiban: number;
  total_ekuitas: number;
  jumlah_transaksi: number;
  jumlah_anggota: number;
  status_laporan: StatusLaporanEnum;
  catatan: string | null;
  dibuat_oleh: string | null;
  diverifikasi_oleh: string | null;
  tanggal_disetujui: string | null;
  file_laporan: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface CreateLaporanPeriodeInput {
  tipe_laporan: TipeLaporanEnum;
  tanggal_mulai: string;
  tanggal_selesai: string;
  total_pendapatan: number;
  sumbangan_anggota?: number;
  dana_kematian?: number;
  dana_sosial?: number;
  pendapatan_investasi?: number;
  pendapatan_jasa?: number;
  pendapatan_lainnya?: number;
  total_pengeluaran: number;
  klaim_kematian?: number;
  bantuan_sosial?: number;
  operasional?: number;
  gaji_dan_tunjangan?: number;
  biaya_administrasi?: number;
  biaya_pemasaran?: number;
  penyusutan?: number;
  pengeluaran_lainnya?: number;
  laba_bersih: number;
  marjin_laba?: number;
  kas_masuk?: number;
  kas_keluar?: number;
  arus_kas_bersih?: number;
  total_aset?: number;
  total_kewajiban?: number;
  total_ekuitas?: number;
  jumlah_transaksi?: number;
  jumlah_anggota?: number;
  status_laporan?: StatusLaporanEnum;
  catatan?: string;
  dibuat_oleh?: string;
  diverifikasi_oleh?: string;
  tanggal_disetujui?: string;
  file_laporan?: string;
}

export interface UpdateLaporanPeriodeInput extends Partial<CreateLaporanPeriodeInput> {}

export interface LaporanPeriodeFilter {
  tipe_laporan?: TipeLaporanEnum;
  status_laporan?: StatusLaporanEnum;
  year?: string;
  month?: string;
  page?: number;
  limit?: number;
}

// NIK Inheritance types
export type StatusKepemilikanEnum = 'aktif' | 'non_aktif' | 'meninggal' | 'dicabut';

export interface NikMaster {
  id: string;
  nik: string;
  created_at: string;
  updated_at: string;
}

export interface NikKepemilikan {
  id: string;
  nik_id: string;
  anggota_id: string | null;
  pewaris_anggota_id?: string | null;
  ahli_waris_anggota_id?: string | null;
  hubungan: string | null;
  status: StatusKepemilikanEnum;
  tanggal_mulai: string;
  tanggal_selesai: string | null;
  is_current: boolean;
  created_at: string;
  updated_at: string;
  nik_master?: { nik: string } | null;
  pewaris_anggota?: { id: string; nama_anggota: string; nik: string } | null;
  ahli_waris_anggota?: { id: string; nama_anggota: string; nik: string } | null;
}

export interface NikKepemilikanWithAnggota extends NikKepemilikan {
  nik_master: NikMaster;
}

export interface CreateNikKepemilikanInput {
  nik_id: string;
  anggota_id: string;
  pewaris_anggota_id?: string | null;
  ahli_waris_anggota_id?: string | null;
  hubungan?: string;
  status?: StatusKepemilikanEnum;
  tanggal_mulai: string;
  tanggal_selesai?: string;
  is_current?: boolean;
}

export interface UpdateNikKepemilikanInput extends Partial<CreateNikKepemilikanInput> {}

// Anggota History types
export type AnggotaHistoryAction = 'CREATE' | 'UPDATE' | 'DELETE';

export interface AnggotaHistory {
  id: string;
  anggota_id: string;
  action: AnggotaHistoryAction;
  changed_by: string | null;
  changed_data: Record<string, any>;
  previous_data: Record<string, any> | null;
  changed_fields: string[] | null;
  created_at: string;
}