/**
 * Keanggotaan — service terkait approval & mutasi anggota.
 *
 * Dipakai oleh:
 *  - app/api/anggota/[id] (PUT/DELETE: admin langsung, cabang → usulan)
 *  - app/api/anggota/approvals (daftar + keputusan usulan)
 *
 * Tabel: anggota_perubahan (approval) & anggota_mutasi (riwayat, append-only)
 * — migration 027.
 */

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-storage';
import type { UpdateAnggotaInput, CreateAnggotaInput } from '@/lib/supabase';
import {
  ADMIN_ROLE_SLUGS,
  evaluateAnggotaCabangScope,
  isAdminRoleUser,
  isPusatOrAdminUser,
  type ActorBranchInfo,
  type ActorLike,
  type BranchTarget,
} from '@/lib/server/anggota-scope';

export { ADMIN_ROLE_SLUGS, isPusatOrAdminUser };

/** Apakah aktor adalah admin (penyetuju) — superuser aplikasi. */
export function isAdminActor(user: ActorLike | null | undefined): boolean {
  return isAdminRoleUser(user);
}

/** Resolve cabang aktor dari tabel `anggota` (berdasarkan `user_id` Prisma). */
export async function resolveActorBranch(
  userId: string | null | undefined,
): Promise<ActorBranchInfo> {
  if (!supabaseAdmin || !userId) {
    return { kodeCabang: null, namaCabang: null };
  }
  const { data } = await supabaseAdmin
    .from('anggota')
    .select('kode_cabang, nama_cabang')
    .eq('user_id', userId)
    .is('deleted_at', null)
    .maybeSingle();

  return {
    kodeCabang: data?.kode_cabang ?? null,
    namaCabang: data?.nama_cabang ?? null,
  };
}

export type AnggotaScopeAssertion =
  | { allowed: true; error: null }
  | { allowed: false; error: NextResponse };

/**
 * Guard terpusat anti-IDOR lintas cabang (H1):
 * - Pusat & Administrator otomatis lolos.
 * - User cabang wajib cocok `kode_cabang` / `nama_cabang` dengan anggota target.
 */
export async function assertAnggotaCabangScope(
  user: ActorLike | null | undefined,
  anggota: BranchTarget,
): Promise<AnggotaScopeAssertion> {
  if (isPusatOrAdminUser(user)) {
    return { allowed: true, error: null };
  }

  const branch = await resolveActorBranch(user?.id);
  const decision = evaluateAnggotaCabangScope(
    {
      isPusatOrAdmin: false,
      kodeCabang: branch.kodeCabang,
      namaCabang: branch.namaCabang,
    },
    anggota,
  );

  if (!decision.allowed) {
    return {
      allowed: false,
      error: NextResponse.json(
        {
          error:
            decision.message ||
            'Anda tidak memiliki akses ke data anggota dari cabang lain.',
          code: 'CROSS_BRANCH_FORBIDDEN',
        },
        { status: 403 },
      ),
    };
  }

  return { allowed: true, error: null };
}

/**
 * Varian helper yang langsung me-lookup `anggota_id` dari DB untuk sub-route
 * yang hanya menerima parameter `id` (mis. kematian, kepengurusan, mutasi,
 * pengakhiran, history).
 */
export async function assertAnggotaIdCabangScope(
  user: ActorLike | null | undefined,
  anggotaId: string,
): Promise<
  | { allowed: true; error: null }
  | { allowed: false; error: NextResponse }
> {
  if (isPusatOrAdminUser(user)) {
    return { allowed: true, error: null };
  }
  if (!supabaseAdmin) {
    return {
      allowed: false,
      error: NextResponse.json(
        { error: 'Supabase admin client tidak dikonfigurasi' },
        { status: 503 },
      ),
    };
  }

  const { data: anggota } = await supabaseAdmin
    .from('anggota')
    .select('id, kode_cabang, nama_cabang')
    .eq('id', anggotaId)
    .is('deleted_at', null)
    .maybeSingle();

  if (!anggota) {
    return {
      allowed: false,
      error: NextResponse.json(
        { error: 'Anggota tidak ditemukan' },
        { status: 404 },
      ),
    };
  }

  return assertAnggotaCabangScope(user, anggota);
}

/**
 * Normalisasi payload update anggota (identik dengan perilaku PUT lama agar
 * data usulan approval menghasilkan hasil apply yang sama).
 */
export function buildAnggotaUpdatePayload(body: UpdateAnggotaInput): Record<string, unknown> {
  return {
    ...body,
    alamat: body.alamat || null,
    rt: body.rt || null,
    rw: body.rw || null,
    kelurahan: body.kelurahan || null,
    kecamatan: body.kecamatan || null,
    provinsi: body.provinsi || null,
    kota: body.kota || null,
    kode_pos: body.kode_pos || null,
    nomor_handphone: body.nomor_handphone || null,
    nomor_telepon: body.nomor_telepon || null,
    email: body.email || null,
    sosial_media: body.sosial_media || null,
    e_ktp: body.e_ktp || null,
    kartu_keluarga: body.kartu_keluarga || null,
    npwp: body.npwp || null,
    tempat_lahir: body.tempat_lahir || null,
    tanggal_lahir: body.tanggal_lahir || null,
    jenis_kelamin: body.jenis_kelamin || null,
    agama: body.agama || null,
    golongan_darah: body.golongan_darah || null,
    besaran_iuran: body.besaran_iuran || null,
    form_kesediaan_iuran: body.form_kesediaan_iuran || null,
    nama_bank: body.nama_bank || null,
    norek_bank: body.norek_bank || null,
    kategori_bantuan: body.kategori_bantuan || null,
    tanggal_terima_bantuan: body.tanggal_terima_bantuan || null,
    gambar_kondisi_tempat_tinggal: body.gambar_kondisi_tempat_tinggal || null,
    alasan_mutasi: body.alasan_mutasi || null,
    tanggal_mutasi: body.tanggal_mutasi || null,
    cabang_pengajuan_mutasi: body.cabang_pengajuan_mutasi || null,
    pusat_pengesahan_mutasi: body.pusat_pengesahan_mutasi || null,
    status_bpjs: body.status_bpjs || null,
    bpjs_kelas: body.bpjs_kelas || null,
    bpjs_insentif: body.bpjs_insentif || null,
    kategori_datul: body.kategori_datul || null,
    media_datul: body.media_datul || null,
    updated_at: new Date().toISOString(),
  };
}

/**
 * Normalisasi payload create anggota (identik dengan perilaku POST lama agar
 * hasil apply usulan create menghasilkan data yang sama).
 */
export function buildAnggotaCreatePayload(body: CreateAnggotaInput): Record<string, unknown> {
  return {
    ...body,
    kategori_anggota: body.kategori_anggota || 'biasa',
    status_anggota: body.status_anggota || 'pegawai',
    status_mps: body.status_mps || 'non_mps',
    status_iuran: body.status_iuran || 'iuran',
    kode_cabang: body.kode_cabang?.trim() || null,
    posisi_kepengurusan: body.posisi_kepengurusan || 'Anggota',
    status_kepesertaan: body.status_kepesertaan || null,
    cabang_kelas: body.cabang_kelas || null,
    cabang_area_regional: body.cabang_area_regional || null,
    cabang_area_witel: body.cabang_area_witel || null,
    pasutri: body.pasutri || null,
    status_perkawinan: body.status_perkawinan || null,
    sk_pensiun: body.sk_pensiun || null,
    nomor_sk_pensiun: body.nomor_sk_pensiun || null,
    alamat: body.alamat || null,
    rt: body.rt || null,
    rw: body.rw || null,
    kelurahan: body.kelurahan || null,
    kecamatan: body.kecamatan || null,
    provinsi: body.provinsi || null,
    kota: body.kota || null,
    kode_pos: body.kode_pos || null,
    nomor_handphone: body.nomor_handphone || null,
    nomor_telepon: body.nomor_telepon || null,
    email: body.email || null,
    sosial_media: body.sosial_media || null,
    e_ktp: body.e_ktp || null,
    kartu_keluarga: body.kartu_keluarga || null,
    npwp: body.npwp || null,
    tempat_lahir: body.tempat_lahir || null,
    tanggal_lahir: body.tanggal_lahir || null,
    jenis_kelamin: body.jenis_kelamin || null,
    agama: body.agama || null,
    golongan_darah: body.golongan_darah || null,
    besaran_iuran: body.besaran_iuran || null,
    form_kesediaan_iuran: body.form_kesediaan_iuran || null,
    nama_bank: body.nama_bank || null,
    norek_bank: body.norek_bank || null,
    kategori_bantuan: body.kategori_bantuan || null,
    tanggal_terima_bantuan: body.tanggal_terima_bantuan || null,
    gambar_kondisi_tempat_tinggal: body.gambar_kondisi_tempat_tinggal || null,
    alasan_mutasi: body.alasan_mutasi || null,
    tanggal_mutasi: body.tanggal_mutasi || null,
    cabang_pengajuan_mutasi: body.cabang_pengajuan_mutasi || null,
    pusat_pengesahan_mutasi: body.pusat_pengesahan_mutasi || null,
    status_bpjs: body.status_bpjs || null,
    bpjs_kelas: body.bpjs_kelas || null,
    bpjs_insentif: body.bpjs_insentif || null,
    kategori_datul: body.kategori_datul || null,
    media_datul: body.media_datul || null,
  };
}

/** Cek duplikasi NIK (mengabaikan record yang dihapus). */
export async function isNikExists(nik: string, excludeId?: string): Promise<boolean> {
  if (!supabaseAdmin || !nik) return false;
  let query = supabaseAdmin.from('anggota').select('id').eq('nik', nik).is('deleted_at', null);
  if (excludeId) query = query.neq('id', excludeId);
  const { data, error } = await query.maybeSingle();
  if (error) {
    console.error('Gagal memeriksa duplikasi NIK:', error.message);
    return true; // fail-safe: anggap duplikat bila cek gagal
  }
  return !!data;
}

/**
 * Catat riwayat mutasi (append-only) bila cabang anggota berubah.
 * Riwayat TIDAK pernah diubah/dihapus — anggota_mutasi hanya menerima INSERT.
 */
export async function recordMutasiIfCabangChanged(
  params: {
    before: Record<string, any>;
    after: Record<string, any>;
    diajukanOleh?: string | null;
    disetujuiOleh?: string | null;
    alasan?: string | null;
  },
  client?: NonNullable<typeof supabaseAdmin>,
): Promise<void> {
  const cabangChanged =
    params.before.nama_cabang !== params.after.nama_cabang ||
    params.before.kode_cabang !== params.after.kode_cabang;

  const db = client ?? supabaseAdmin;
  if (!cabangChanged || !db) return;

  const tanggalEfektif =
    params.after.tanggal_mutasi ||
    (params.after.updated_at ? String(params.after.updated_at).slice(0, 10) : null);

  const { error } = await db.from('anggota_mutasi').insert({
    anggota_id: params.after.id,
    nik: params.after.nik ?? params.before.nik ?? null,
    cabang_asal: params.before.nama_cabang ?? null,
    cabang_tujuan: params.after.nama_cabang ?? null,
    kode_cabang_asal: params.before.kode_cabang ?? null,
    kode_cabang_tujuan: params.after.kode_cabang ?? null,
    tanggal_efektif: tanggalEfektif,
    diajukan_oleh: params.diajukanOleh ?? null,
    disetujui_oleh: params.disetujuiOleh ?? null,
    alasan: params.alasan ?? params.after.alasan_mutasi ?? null,
  });

  if (error) {
    // Riwayat gagal dicatat — dilaporkan agar terlihat (data mutasi tetap terjadi).
    console.error('Gagal mencatat riwayat mutasi anggota:', error.message);
  }
}

/**
 * Apakah anggota masih memiliki pengajuan Dana Kematian aktif?
 * Mencegah penghapusan yang merusak relasi / transaksi historis.
 */
export async function hasActiveDakemTransactions(anggotaId: string): Promise<boolean> {
  if (!supabaseAdmin) return false;
  const { data, error } = await supabaseAdmin
    .from('dana_kematian')
    .select('id')
    .eq('anggota_id', anggotaId)
    .is('deleted_at', null)
    .not('status_proses', 'in', '(batal)')
    .limit(1);
  if (error) {
    console.error('Gagal memeriksa transaksi Dana Kematian anggota:', error.message);
    return true; // fail-safe: anggap ada bila cek gagal
  }
  return (data || []).length > 0;
}
