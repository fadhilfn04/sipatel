/**
 * S4 (Fase 1) + M5 (Batch 3) — Endpoint penyajian dokumen via Signed URL.
 * GET /api/files?path=<folder/file.ext>&bucket=<anggota|dana-kematian>
 *
 * Keamanan berlapis:
 *   1. Session NextAuth (wajib — dokumen tidak pernah public).
 *   2. Permission per bucket:
 *      - dana-kematian → kapabilitas Dakem (manage_pc / verify_pp / access / manage_laporan).
 *      - anggota → permission Keanggotaan (view/manage/access/kematian/pengakhiran/kepengurusan).
 *   3. Validasi path ketat (anti path traversal) + validasi kepemilikan cabang
 *      untuk user non-Pusat/non-Admin bila file terikat pada record DB.
 *   4. Redirect 302 ke signed URL berumur 300 detik (bucket private = S5).
 */
import { NextRequest, NextResponse } from 'next/server';
import {
  ENTRY_KEMATIAN_VIEW_PERMISSIONS,
  hasAnyPermission,
  KEPENGURUSAN_VIEW_PERMISSIONS,
  PENGAKHIRAN_VIEW_PERMISSIONS,
  PERMISSIONS,
} from '@/lib/rbac';
import { getCurrentUser } from '@/lib/rbac-server';
import {
  evaluateAnggotaCabangScope,
  isPusatOrAdminUser,
} from '@/lib/server/anggota-scope';
import { isOwnedByActor } from '@/lib/server/dakem-claim-rules';
import {
  getActorCabang,
  getDakemActorContext,
} from '@/lib/server/dakem-enforcement';
import {
  extractAndValidateStoragePath,
  isValidUploadBucket,
} from '@/lib/server/upload-guard';
import { supabaseAdmin } from '@/lib/supabase-storage';

const DAKEM_FILE_COLUMNS = [
  'file_sk_pensiun',
  'file_surat_kematian',
  'file_surat_pernyataan_ahli_waris',
  'file_kartu_keluarga',
  'file_e_ktp',
  'file_surat_nikah',
  'file_surat_keterangan',
  'file_dokumen_pendukung',
  'file_bukti_penyerahan',
  'file_buku_rekening',
  'file_surat_kuasa',
  'file_berita_acara',
  'file_laporan_keuangan',
  'file_laporan_feedback',
] as const;

const ANGGOTA_FILE_COLUMNS = [
  'gambar_kondisi_tempat_tinggal',
  'e_ktp',
  'kartu_keluarga',
  'npwp',
] as const;

function buildPathOrFilter(columns: readonly string[], storagePath: string): string {
  const escaped = storagePath.replace(/%/g, '\\%').replace(/_/g, '\\_');
  const pattern = `"%/${escaped}"`;
  return columns.map((col) => `${col}.ilike.${pattern}`).join(',');
}

export async function GET(request: NextRequest) {
  try {
    // 1) Session wajib.
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Silakan login terlebih dahulu' },
        { status: 401 },
      );
    }

    if (!supabaseAdmin) {
      return NextResponse.json(
        { error: 'Supabase admin client tidak dikonfigurasi' },
        { status: 503 },
      );
    }

    // 2) Validasi parameter & path ketat.
    const { searchParams } = new URL(request.url);
    const rawPath = searchParams.get('path') || '';
    const rawBucket = searchParams.get('bucket') || '';

    if (!rawPath || !rawBucket) {
      return NextResponse.json(
        { error: 'Parameter path dan bucket wajib diisi' },
        { status: 400 },
      );
    }
    if (!isValidUploadBucket(rawBucket)) {
      return NextResponse.json(
        { error: 'Bucket tidak dikenal' },
        { status: 400 },
      );
    }

    const parsedPath = extractAndValidateStoragePath(rawPath, rawBucket);
    if (!parsedPath.valid) {
      return NextResponse.json(
        { error: 'Path dokumen tidak valid' },
        { status: 400 },
      );
    }

    // 3) Permission gate per bucket.
    if (rawBucket === 'dana-kematian') {
      const canDakem = hasAnyPermission(user, [
        PERMISSIONS.ACCESS_DANA_KEMATIAN,
        PERMISSIONS.MANAGE_DANA_KEMATIAN,
        PERMISSIONS.DAKEM_MANAGE_PC,
        PERMISSIONS.DAKEM_VERIFY_PP,
        ...(parsedPath.folder === 'laporan-periode'
          ? [PERMISSIONS.MANAGE_LAPORAN, PERMISSIONS.ACCESS_KEUANGAN]
          : []),
      ]);
      if (!canDakem) {
        return NextResponse.json(
          { error: 'Anda tidak memiliki akses ke dokumen Dana Kematian' },
          { status: 403 },
        );
      }
    } else {
      const canKeanggotaan = hasAnyPermission(user, [
        PERMISSIONS.VIEW_KEANGGOTAAN,
        PERMISSIONS.MANAGE_KEANGGOTAAN,
        PERMISSIONS.ACCESS_KEANGGOTAAN,
        ...ENTRY_KEMATIAN_VIEW_PERMISSIONS,
        ...PENGAKHIRAN_VIEW_PERMISSIONS,
        ...KEPENGURUSAN_VIEW_PERMISSIONS,
      ]);
      if (!canKeanggotaan) {
        return NextResponse.json(
          { error: 'Anda tidak memiliki akses ke dokumen anggota' },
          { status: 403 },
        );
      }
    }

    // 4) M5: Validasi kepemilikan cabang untuk user non-Pusat/non-Admin
    //    bila path file terikat pada record bisnis di database.
    const dakemActor = await getDakemActorContext();
    const isPusatOrAdmin =
      isPusatOrAdminUser(user) || dakemActor.isSuperuser || dakemActor.canVerifyPP;

    if (!isPusatOrAdmin) {
      const actorCabang = await getActorCabang(user.id);
      const pcActor = {
        isPusat: false,
        userId: user.id,
        kodeCabang: actorCabang.kode_cabang || actorCabang.nama_cabang || null,
        namaCabang: actorCabang.nama_cabang || null,
      };

      if (rawBucket === 'dana-kematian') {
        const { data: boundClaims } = await supabaseAdmin
          .from('dana_kematian')
          .select('id, claim_status, cabang_pemilik_kode, cabang_asal_melapor')
          .is('deleted_at', null)
          .or(buildPathOrFilter(DAKEM_FILE_COLUMNS, parsedPath.path));

        for (const claim of boundClaims || []) {
          if (!isOwnedByActor(claim, pcActor)) {
            return NextResponse.json(
              {
                error:
                  'Anda tidak memiliki akses ke dokumen pengajuan Dana Kematian milik cabang lain.',
                code: 'CROSS_BRANCH_FORBIDDEN',
              },
              { status: 403 },
            );
          }
        }

        if (parsedPath.folder === 'laporan-periode') {
          const { data: boundReports } = await supabaseAdmin
            .from('laporan_periode_dakem')
            .select('id, cabang')
            .ilike('file_laporan', `%/${parsedPath.path}`);

          for (const report of boundReports || []) {
            const scope = evaluateAnggotaCabangScope(
              {
                isPusatOrAdmin: false,
                kodeCabang: actorCabang.kode_cabang,
                namaCabang: actorCabang.nama_cabang,
              },
              { nama_cabang: report.cabang },
            );
            if (!scope.allowed) {
              return NextResponse.json(
                {
                  error:
                    'Anda tidak memiliki akses ke file laporan periode milik cabang lain.',
                  code: 'CROSS_BRANCH_FORBIDDEN',
                },
                { status: 403 },
              );
            }
          }
        }
      } else {
        const pathPattern = `%/${parsedPath.path}`;
        const [
          anggotaRes,
          kematianRes,
          pengakhiranRes,
          kepengurusanRes,
          rekeningRes,
          iuranRes,
        ] = await Promise.all([
          supabaseAdmin
            .from('anggota')
            .select('id, kode_cabang, nama_cabang')
            .is('deleted_at', null)
            .or(buildPathOrFilter(ANGGOTA_FILE_COLUMNS, parsedPath.path)),
          supabaseAdmin
            .from('anggota_kematian')
            .select('id, anggota:anggota_id(kode_cabang, nama_cabang)')
            .is('deleted_at', null)
            .ilike('file_surat_kematian', pathPattern),
          supabaseAdmin
            .from('pengakhiran_keanggotaan')
            .select('id, kode_cabang, nama_cabang')
            .is('deleted_at', null)
            .ilike('file_dokumen_pendukung', pathPattern),
          supabaseAdmin
            .from('anggota_kepengurusan')
            .select('id, kode_cabang, nama_cabang')
            .is('deleted_at', null)
            .ilike('file_sk', pathPattern),
          supabaseAdmin
            .from('anggota_rekening')
            .select('id, anggota:anggota_id(kode_cabang, nama_cabang)')
            .ilike('dokumen_pendukung', pathPattern),
          supabaseAdmin
            .from('ketersediaan_iuran')
            .select('id, kode_cabang, nama_cabang')
            .is('deleted_at', null)
            .ilike('file_scan_iuran', pathPattern),
        ]);

        const branchTargets: Array<{
          kode_cabang?: string | null;
          nama_cabang?: string | null;
        }> = [];

        for (const r of anggotaRes.data || []) branchTargets.push(r);
        for (const r of kematianRes.data || []) {
          const a = Array.isArray(r.anggota) ? r.anggota[0] : r.anggota;
          if (a) branchTargets.push(a);
        }
        for (const r of pengakhiranRes.data || []) branchTargets.push(r);
        for (const r of kepengurusanRes.data || []) branchTargets.push(r);
        for (const r of rekeningRes.data || []) {
          const a = Array.isArray(r.anggota) ? r.anggota[0] : r.anggota;
          if (a) branchTargets.push(a);
        }
        for (const r of iuranRes.data || []) branchTargets.push(r);

        for (const target of branchTargets) {
          const scope = evaluateAnggotaCabangScope(
            {
              isPusatOrAdmin: false,
              kodeCabang: actorCabang.kode_cabang,
              namaCabang: actorCabang.nama_cabang,
            },
            target,
          );
          if (!scope.allowed) {
            return NextResponse.json(
              {
                error:
                  'Anda tidak memiliki akses ke dokumen anggota milik cabang lain.',
                code: 'CROSS_BRANCH_FORBIDDEN',
              },
              { status: 403 },
            );
          }
        }
      }
    }

    // 5) Signed URL (300 detik — cukup untuk preview/download, terlalu
    //    singkat untuk dibagikan ke pihak luar).
    const { data, error } = await supabaseAdmin.storage
      .from(rawBucket)
      .createSignedUrl(parsedPath.path, 300);

    if (error || !data?.signedUrl) {
      return NextResponse.json(
        { error: 'Dokumen tidak ditemukan atau tidak dapat diakses' },
        { status: 404 },
      );
    }

    // 6) 302 redirect — frontend dapat memakai URL endpoint ini langsung
    //    sebagai href/src (signed URL tidak tertanam permanen di markup).
    return NextResponse.redirect(data.signedUrl, 302);
  } catch (error) {
    console.error('Error in GET /api/files:', error);
    return NextResponse.json(
      { error: 'Terjadi kesalahan pada server' },
      { status: 500 },
    );
  }
}
