import { NextRequest, NextResponse } from 'next/server';
import { guardPermissions } from '@/lib/api-guard';
import { isAdminActor } from '@/lib/server/anggota-service';
import {
  getActorCabang,
  getDakemActorContext,
} from '@/lib/server/dakem-enforcement';
import {
  evaluateAnggotaFileDeletion,
  evaluateDakemFileDeletion,
  extractAndValidateStoragePath,
  getRequiredUploadPermissions,
  isValidUploadBucket,
  isValidUploadFolder,
  type UploadBucket,
} from '@/lib/server/upload-guard';
import {
  supabaseAdmin,
  uploadToSupabaseStorageGeneric,
} from '@/lib/supabase-storage';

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

function buildPostgrestPathOrFilter(
  columns: readonly string[],
  storagePath: string,
): string {
  // Quotes melindungi spasi/kurung pada nama file; double-quote ditolak oleh validator path.
  const escaped = storagePath.replace(/%/g, '\\%').replace(/_/g, '\\_');
  const pattern = `"%/${escaped}"`;
  return columns.map((col) => `${col}.ilike.${pattern}`).join(',');
}

// POST /api/upload - Upload file to Supabase storage
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const rawBucket = formData.get('bucket') as string | null;
    const folder = formData.get('folder') as string | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    if (!rawBucket || !isValidUploadBucket(rawBucket)) {
      return NextResponse.json(
        { error: 'Invalid bucket specified' },
        { status: 400 },
      );
    }
    const bucket: UploadBucket = rawBucket;

    if (!folder || !isValidUploadFolder(bucket, folder)) {
      return NextResponse.json(
        { error: `Invalid folder specified for ${bucket} bucket` },
        { status: 400 },
      );
    }

    // RBAC gate per bucket (+ folder) selaras dengan /api/files.
    const guard = await guardPermissions(
      getRequiredUploadPermissions(bucket, folder),
      `Anda tidak memiliki akses untuk mengunggah dokumen ke bucket ${bucket}`,
    );
    if (guard.error) return guard.error;

    const url = await uploadToSupabaseStorageGeneric(file, bucket, folder);

    return NextResponse.json({
      success: true,
      url,
    });
  } catch (error) {
    console.error('Error uploading file:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to upload file',
        success: false,
      },
      { status: 500 },
    );
  }
}

// DELETE /api/upload - Delete file from Supabase storage
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const url = searchParams.get('url');
    const rawBucket = searchParams.get('bucket') || 'dana-kematian';

    if (!url) {
      return NextResponse.json(
        { error: 'No file URL provided' },
        { status: 400 },
      );
    }

    if (!isValidUploadBucket(rawBucket)) {
      return NextResponse.json(
        { error: 'Invalid bucket specified' },
        { status: 400 },
      );
    }
    const bucket: UploadBucket = rawBucket;

    const parsedPath = extractAndValidateStoragePath(url, bucket);
    if (!parsedPath.valid) {
      return NextResponse.json({ error: parsedPath.error }, { status: 400 });
    }

    // 1) RBAC gate per bucket (+ folder).
    const guard = await guardPermissions(
      getRequiredUploadPermissions(bucket, parsedPath.folder),
      `Anda tidak memiliki akses untuk menghapus dokumen pada bucket ${bucket}`,
    );
    if (guard.error) return guard.error;

    if (!supabaseAdmin) {
      return NextResponse.json(
        { error: 'Supabase admin client tidak dikonfigurasi' },
        { status: 503 },
      );
    }

    const user = guard.user;
    const dakemActor = await getDakemActorContext();
    const isAdminOrPusat =
      isAdminActor(user) || dakemActor.isSuperuser || dakemActor.canVerifyPP;
    const actorCabang = await getActorCabang(user.id);

    // 2) Cek ikatan dokumen di DB: proteksi status terkunci & anti hapus lintas cabang.
    if (bucket === 'dana-kematian') {
      const orFilter = buildPostgrestPathOrFilter(
        DAKEM_FILE_COLUMNS,
        parsedPath.path,
      );
      const { data: boundClaims, error: claimQueryError } = await supabaseAdmin
        .from('dana_kematian')
        .select(
          'id, status_proses, claim_status, cabang_pemilik_kode, cabang_asal_melapor',
        )
        .is('deleted_at', null)
        .or(orFilter);

      if (claimQueryError) {
        console.error('Error checking bound dakem claims:', claimQueryError);
        return NextResponse.json(
          { error: 'Gagal memverifikasi kepemilikan dokumen' },
          { status: 500 },
        );
      }

      for (const claim of boundClaims || []) {
        const decision = evaluateDakemFileDeletion(claim, {
          userId: user.id,
          isPusat: isAdminOrPusat,
          kodeCabang: actorCabang.kode_cabang,
          namaCabang: actorCabang.nama_cabang,
        });
        if (!decision.allowed) {
          return NextResponse.json(
            {
              error: decision.message,
              code: decision.code || 'PERMISSION_DENIED',
            },
            { status: decision.status ?? 403 },
          );
        }
      }

      // Cek pula keterikatan pada laporan_periode_dakem untuk folder laporan-periode.
      if (parsedPath.folder === 'laporan-periode' && !isAdminOrPusat) {
        const { data: boundReports } = await supabaseAdmin
          .from('laporan_periode_dakem')
          .select('id, cabang')
          .ilike('file_laporan', `%/${parsedPath.path}`);

        for (const report of boundReports || []) {
          const decision = evaluateAnggotaFileDeletion(
            { nama_cabang: report.cabang },
            {
              isAdminOrPusat: false,
              kodeCabang: actorCabang.kode_cabang,
              namaCabang: actorCabang.nama_cabang,
            },
          );
          if (!decision.allowed) {
            return NextResponse.json(
              {
                error: decision.message,
                code: decision.code || 'PERMISSION_DENIED',
              },
              { status: decision.status ?? 403 },
            );
          }
        }
      }
    } else {
      // Bucket `anggota`: cek keterikatan di tabel anggota & sub-modul keanggotaan.
      const orFilter = buildPostgrestPathOrFilter(
        ANGGOTA_FILE_COLUMNS,
        parsedPath.path,
      );
      const pathPattern = `%/${parsedPath.path}`;

      const [anggotaRes, kematianRes, pengakhiranRes, kepengurusanRes, rekeningRes] =
        await Promise.all([
          supabaseAdmin
            .from('anggota')
            .select('id, kode_cabang, nama_cabang')
            .is('deleted_at', null)
            .or(orFilter),
          supabaseAdmin
            .from('anggota_kematian')
            .select('id, anggota:anggota_id(kode_cabang, nama_cabang)')
            .is('deleted_at', null)
            .ilike('file_surat_kematian', pathPattern),
          supabaseAdmin
            .from('pengakhiran_keanggotaan')
            .select('id, status, kode_cabang, nama_cabang')
            .is('deleted_at', null)
            .ilike('file_dokumen_pendukung', pathPattern),
          supabaseAdmin
            .from('anggota_kepengurusan')
            .select('id, status, kode_cabang, nama_cabang')
            .is('deleted_at', null)
            .ilike('file_sk', pathPattern),
          supabaseAdmin
            .from('anggota_rekening')
            .select('id, anggota:anggota_id(kode_cabang, nama_cabang)')
            .ilike('dokumen_pendukung', pathPattern),
        ]);

      const bindings: Array<{
        kode_cabang?: string | null;
        nama_cabang?: string | null;
        workflow_status?: string | null;
      }> = [];

      for (const row of anggotaRes.data || []) {
        bindings.push({ kode_cabang: row.kode_cabang, nama_cabang: row.nama_cabang });
      }
      for (const row of kematianRes.data || []) {
        const anggota = Array.isArray(row.anggota) ? row.anggota[0] : row.anggota;
        bindings.push({
          kode_cabang: anggota?.kode_cabang ?? null,
          nama_cabang: anggota?.nama_cabang ?? null,
        });
      }
      for (const row of pengakhiranRes.data || []) {
        bindings.push({
          kode_cabang: row.kode_cabang,
          nama_cabang: row.nama_cabang,
          workflow_status: row.status,
        });
      }
      for (const row of kepengurusanRes.data || []) {
        bindings.push({
          kode_cabang: row.kode_cabang,
          nama_cabang: row.nama_cabang,
          workflow_status: row.status,
        });
      }
      for (const row of rekeningRes.data || []) {
        const anggota = Array.isArray(row.anggota) ? row.anggota[0] : row.anggota;
        bindings.push({
          kode_cabang: anggota?.kode_cabang ?? null,
          nama_cabang: anggota?.nama_cabang ?? null,
        });
      }

      for (const binding of bindings) {
        const decision = evaluateAnggotaFileDeletion(binding, {
          isAdminOrPusat,
          kodeCabang: actorCabang.kode_cabang,
          namaCabang: actorCabang.nama_cabang,
        });
        if (!decision.allowed) {
          return NextResponse.json(
            {
              error: decision.message,
              code: decision.code || 'PERMISSION_DENIED',
            },
            { status: decision.status ?? 403 },
          );
        }
      }
    }

    // 3) Hapus objek langsung menggunakan path tervalidasi.
    const { error: removeError } = await supabaseAdmin.storage
      .from(bucket)
      .remove([parsedPath.path]);

    if (removeError) {
      console.error('Supabase storage deletion error:', removeError);
      return NextResponse.json(
        { error: removeError.message, success: false },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      message: 'File berhasil dihapus',
    });
  } catch (error) {
    console.error('Error deleting file:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to delete file',
        success: false,
      },
      { status: 500 },
    );
  }
}
