import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { getClientIP } from '@/lib/api';
import { evaluateAnggotaCabangScope } from '@/lib/server/anggota-scope';
import { logBatchOperation } from '@/lib/server/audit-service';
import { getMaxDeathClaimPeriodYears } from '@/lib/server/dakem-config';
import {
  getActorCabang,
  getDakemActorContext,
} from '@/lib/server/dakem-enforcement';
import { getActorClient } from '@/lib/supabase-actor';
import {
  getDeathClaimPeriodExceededMessage,
  isDeathClaimWithinPeriod,
} from '@/lib/utils/death-claim-period';
import authOptions from '@/app/api/auth/[...nextauth]/auth-options';

async function getClient(request?: NextRequest) {
  // Client dengan header aktor — audit_log mencatat pelaku (migration 036).
  return getActorClient({ request });
}

export interface ImportRow {
  nik: string;
  tanggal_meninggal: string;
  nama_ahli_waris: string;
  status_ahli_waris: string;
  besaran_dana_kematian: string;
  penyebab_meninggal?: string;
  tanggal_lapor_keluarga?: string;
  tanggal_terima_berkas?: string;
  keterangan?: string;
}

export interface ImportRowResult {
  row: number;
  nik: string;
  nama_anggota: string;
  success: boolean;
  error?: string;
}

const VALID_STATUS_AHLI_WARIS = ['istri', 'suami', 'anak', 'keluarga'];
const toDate = (v: string | undefined) => (v && v.trim() ? v.trim() : null);

export async function POST(request: NextRequest) {
  try {
    // Auth: impor massal hanya untuk kapabilitas Dana Kematian (PC/PP/superuser).
    const actor = await getDakemActorContext();
    if (!actor.userId) {
      return NextResponse.json(
        { error: 'Silakan login terlebih dahulu', code: 'UNAUTHORIZED' },
        { status: 401 },
      );
    }
    if (!actor.canManagePC) {
      return NextResponse.json(
        {
          error: 'Anda tidak memiliki akses untuk mengimpor pengajuan Dana Kematian',
          code: 'PERMISSION_DENIED',
        },
        { status: 403 },
      );
    }

    const body = await request.json();
    const rows: ImportRow[] = body?.rows;
    const fileName: string | null =
      typeof body?.fileName === 'string' ? body.fileName : null;

    if (!Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json({ error: 'No rows provided' }, { status: 400 });
    }

    if (rows.length > 500) {
      return NextResponse.json(
        { error: 'Maximum 500 rows per import' },
        { status: 400 },
      );
    }

    const client = await getClient(request);
    const [actorCabang, maxYears, session] = await Promise.all([
      getActorCabang(actor.userId),
      getMaxDeathClaimPeriodYears(),
      getServerSession(authOptions),
    ]);
    const actorNama = session?.user?.name || 'Sistem';

    // Collect all unique NIKs and look them up in bulk (include kode_cabang & status_keanggotaan)
    const niks = Array.from(
      new Set(rows.map((r) => r.nik?.trim()).filter(Boolean)),
    );
    const { data: anggotaList } = await client
      .from('anggota')
      .select(
        'id, nik, nama_anggota, status_anggota, status_mps, status_keanggotaan, kode_cabang, nama_cabang',
      )
      .in('nik', niks)
      .is('deleted_at', null);

    const anggotaByNik = new Map((anggotaList || []).map((a) => [a.nik, a]));

    // Check which anggota_ids already have active claims
    const anggotaIds = (anggotaList || []).map((a) => a.id);
    const { data: existingClaims } =
      anggotaIds.length > 0
        ? await client
            .from('dana_kematian')
            .select('anggota_id')
            .in('anggota_id', anggotaIds)
            .not('status_proses', 'in', '(ditolak,batal)')
            .is('deleted_at', null)
        : { data: [] };

    const claimedIds = new Set(
      (existingClaims || []).map((c) => c.anggota_id),
    );
    const seenAnggotaIds = new Set<string>();

    const results: ImportRowResult[] = [];
    const toInsert: Record<string, unknown>[] = [];
    const now = new Date();
    const nowIso = now.toISOString();

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const rowNum = i + 1;
      const nik = r.nik?.trim();

      if (!nik) {
        results.push({
          row: rowNum,
          nik: '',
          nama_anggota: '',
          success: false,
          error: 'NIK wajib diisi',
        });
        continue;
      }

      const anggota = anggotaByNik.get(nik);
      if (!anggota) {
        results.push({
          row: rowNum,
          nik,
          nama_anggota: '',
          success: false,
          error: `NIK ${nik} tidak ditemukan di data anggota`,
        });
        continue;
      }

      // H6: Tolak anggota non-aktif / berhenti
      if (anggota.status_keanggotaan && anggota.status_keanggotaan !== 'aktif') {
        results.push({
          row: rowNum,
          nik,
          nama_anggota: anggota.nama_anggota,
          success: false,
          error: `Anggota berstatus tidak aktif (${anggota.status_keanggotaan}) dan tidak dapat diajukan Dana Kematian`,
        });
        continue;
      }

      // H6: Batasi cakupan cabang bagi user PC (anti impor lintas cabang)
      if (actor.isCabangOnly) {
        const scope = evaluateAnggotaCabangScope(
          {
            isPusatOrAdmin: false,
            kodeCabang: actorCabang.kode_cabang,
            namaCabang: actorCabang.nama_cabang,
          },
          {
            kode_cabang: anggota.kode_cabang,
            nama_cabang: anggota.nama_cabang,
          },
        );
        if (!scope.allowed) {
          results.push({
            row: rowNum,
            nik,
            nama_anggota: anggota.nama_anggota,
            success: false,
            error:
              scope.message ||
              `Anggota berasal dari cabang lain (${anggota.nama_cabang}) dan di luar cakupan cabang Anda`,
          });
          continue;
        }
      }

      if (claimedIds.has(anggota.id) || seenAnggotaIds.has(anggota.id)) {
        results.push({
          row: rowNum,
          nik,
          nama_anggota: anggota.nama_anggota,
          success: false,
          error: `${anggota.nama_anggota} sudah memiliki pengajuan dana kematian aktif`,
        });
        continue;
      }

      if (!r.tanggal_meninggal?.trim()) {
        results.push({
          row: rowNum,
          nik,
          nama_anggota: anggota.nama_anggota,
          success: false,
          error: 'Tanggal meninggal wajib diisi',
        });
        continue;
      }

      const tanggalMeninggal = r.tanggal_meninggal.trim();
      const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
      if (!dateRegex.test(tanggalMeninggal)) {
        results.push({
          row: rowNum,
          nik,
          nama_anggota: anggota.nama_anggota,
          success: false,
          error: 'Format tanggal harus YYYY-MM-DD',
        });
        continue;
      }

      // H6: Validasi batas masa pengajuan (default 4 tahun, dinamis via dana_kematian_config)
      if (!isDeathClaimWithinPeriod(tanggalMeninggal, now, maxYears)) {
        results.push({
          row: rowNum,
          nik,
          nama_anggota: anggota.nama_anggota,
          success: false,
          error: getDeathClaimPeriodExceededMessage(maxYears),
        });
        continue;
      }

      if (!r.nama_ahli_waris?.trim()) {
        results.push({
          row: rowNum,
          nik,
          nama_anggota: anggota.nama_anggota,
          success: false,
          error: 'Nama ahli waris wajib diisi',
        });
        continue;
      }

      const statusAW = r.status_ahli_waris?.trim().toLowerCase();
      if (!VALID_STATUS_AHLI_WARIS.includes(statusAW)) {
        results.push({
          row: rowNum,
          nik,
          nama_anggota: anggota.nama_anggota,
          success: false,
          error: `Status ahli waris tidak valid (gunakan: ${VALID_STATUS_AHLI_WARIS.join(', ')})`,
        });
        continue;
      }

      const besaran = parseFloat(
        r.besaran_dana_kematian?.toString().replace(/[^\d.]/g, '') || '0',
      );
      if (!besaran || besaran <= 0) {
        results.push({
          row: rowNum,
          nik,
          nama_anggota: anggota.nama_anggota,
          success: false,
          error:
            'Besaran dana kematian wajib diisi dan harus berupa angka positif',
        });
        continue;
      }

      seenAnggotaIds.add(anggota.id);

      const cabangPemilikKode =
        (actor.isCabangOnly ? actorCabang.kode_cabang : anggota.kode_cabang) ||
        anggota.kode_cabang ||
        actorCabang.kode_cabang ||
        null;

      toInsert.push({
        anggota_id: anggota.id,
        nama_anggota: anggota.nama_anggota,
        status_anggota: anggota.status_anggota,
        status_mps: anggota.status_mps,
        cabang_asal_melapor: anggota.nama_cabang,
        tanggal_meninggal: tanggalMeninggal,
        nama_ahli_waris: r.nama_ahli_waris.trim(),
        status_ahli_waris: statusAW,
        besaran_dana_kematian: besaran,
        penyebab_meninggal: toDate(r.penyebab_meninggal) || null,
        tanggal_lapor_keluarga: toDate(r.tanggal_lapor_keluarga),
        cabang_tanggal_awal_terima_berkas: toDate(r.tanggal_terima_berkas),
        keterangan: r.keterangan?.trim() || null,
        status_proses: 'draft',
        // H6: Penugasan & kepemilikan otomatis + timeline awal + audit context
        claim_status: 'diklaim',
        cabang_pemilik_kode: cabangPemilikKode,
        diklaim_oleh: actor.userId,
        diklaim_pada: nowIso,
        waktu_0: nowIso,
        data_perubahan: {
          actor_id: actor.userId,
          actor_role: actor.canVerifyPP ? 'pusat' : 'cabang',
          actor_nama: actorNama,
          actor_cabang: anggota.nama_cabang || null,
          catatan: 'Import massal pengajuan Dana Kematian',
        },
        created_at: nowIso,
        updated_at: nowIso,
        // _rowNum is a temporary marker — removed before insert
        _rowNum: rowNum,
        _nik: nik,
        _nama: anggota.nama_anggota,
      });
    }

    // Insert valid rows
    const insertPayload = toInsert.map((item) => {
      const rest = { ...item };
      delete rest._rowNum;
      delete rest._nik;
      delete rest._nama;
      return rest;
    });

    let insertedCount = 0;
    if (insertPayload.length > 0) {
      const { error: insertError } = await client
        .from('dana_kematian')
        .insert(insertPayload);

      if (insertError) {
        await logBatchOperation({
          operationType: 'import_dana_kematian',
          tableName: 'dana_kematian',
          totalRecords: rows.length,
          successCount: 0,
          failureCount: rows.length,
          errorSummary: insertError.message,
          fileName,
          status: 'failed',
          performedBy: actor.userId,
          ipAddress: getClientIP(request),
          userAgent: request.headers.get('user-agent'),
        });
        return NextResponse.json(
          { error: `Gagal menyimpan data: ${insertError.message}` },
          { status: 500 },
        );
      }
      insertedCount = insertPayload.length;
    }

    // Build success results for inserted rows
    toInsert.forEach((r) => {
      results.push({
        row: r._rowNum as number,
        nik: r._nik as string,
        nama_anggota: r._nama as string,
        success: true,
      });
    });

    results.sort((a, b) => a.row - b.row);

    const failedCount = rows.length - insertedCount;
    const errorSamples = results
      .filter((r) => !r.success && r.error)
      .slice(0, 5)
      .map((r) => `Baris ${r.row}: ${r.error}`);

    await logBatchOperation({
      operationType: 'import_dana_kematian',
      tableName: 'dana_kematian',
      totalRecords: rows.length,
      successCount: insertedCount,
      failureCount: failedCount,
      errorSummary: errorSamples.length > 0 ? errorSamples.join('; ') : null,
      fileName,
      status:
        insertedCount === 0
          ? 'failed'
          : failedCount > 0
            ? 'partial'
            : 'completed',
      performedBy: actor.userId,
      ipAddress: getClientIP(request),
      userAgent: request.headers.get('user-agent'),
      metadata: {
        actor_role: actor.roleSlug,
        max_claim_period_years: maxYears,
      },
    });

    return NextResponse.json({
      total: rows.length,
      inserted: insertedCount,
      failed: failedCount,
      results,
    });
  } catch (error) {
    console.error('Import error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Import gagal' },
      { status: 500 },
    );
  }
}
