import { NextRequest, NextResponse } from 'next/server';
import { PERMISSIONS } from '@/lib/rbac';
import {
  notAuthenticatedResponse,
  requirePermission,
  unauthorizedResponse,
} from '@/lib/rbac-server';
import {
  evaluateTwoStageWorkflowActor,
  type TwoStageWorkflowStatus,
} from '@/lib/server/anggota-scope';
import {
  assertAnggotaCabangScope,
  recordMutasiIfCabangChanged,
  resolveActorBranch,
} from '@/lib/server/anggota-service';
import { getActorClient } from '@/lib/supabase-actor';
import {
  getMutasiCabangStatusConfig,
  isValidMutasiCabangTransition,
} from '@/lib/workflow/mutasi-cabang-status';

async function getClient(request?: NextRequest) {
  // Client dengan header aktor — audit_log mencatat pelaku (migration 036).
  return getActorClient({ request });
}

function actorName(user: { name?: string | null; email?: string | null; id: string }): string {
  return user.name || user.email || user.id;
}

/**
 * GET /api/mutasi-cabang/[id]
 *
 * Detail pengajuan mutasi cabang — khusus pengurus/admin (manage keanggotaan).
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requirePermission(PERMISSIONS.MANAGE_KEANGGOTAAN);

    const { id } = await context.params;
    const client = await getClient(request);

    const { data, error } = await client
      .from('pengajuan_mutasi_cabang')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      console.error('Error fetching pengajuan mutasi cabang:', error);
      return NextResponse.json(
        { error: 'Gagal mengambil detail pengajuan mutasi cabang', details: error.message },
        { status: 500 },
      );
    }

    if (!data) {
      return NextResponse.json({ error: 'Pengajuan mutasi cabang tidak ditemukan' }, { status: 404 });
    }

    const scope = await assertAnggotaCabangScope(user, {
      kode_cabang: data.kode_cabang_asal,
      nama_cabang: data.cabang_asal,
    });
    if (!scope.allowed) return scope.error;

    return NextResponse.json({ data });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Terjadi kesalahan pada server';
    if (message === 'UNAUTHORIZED') return notAuthenticatedResponse();
    if (message === 'FORBIDDEN') {
      return unauthorizedResponse('Anda tidak memiliki akses ke pengajuan mutasi cabang');
    }
    console.error('Error in GET /api/mutasi-cabang/[id]:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan pada server' }, { status: 500 });
  }
}

/**
 * PATCH /api/mutasi-cabang/[id]
 *
 * Verifikasi PC / keputusan PP / pembatalan mutasi cabang (H2):
 *  - Pemisahan role PC vs PP (`disetujui_pp` wajib PP/Administrator).
 *  - Optimistic lock `.eq('status', existing.status)`.
 *  - Saat `disetujui_pp`: perbarui `anggota.nama_cabang` & `kode_cabang` ke cabang
 *    tujuan lalu catat riwayat append-only ke `anggota_mutasi`.
 */
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requirePermission(PERMISSIONS.MANAGE_KEANGGOTAAN);

    const { id } = await context.params;
    const body = await request.json();
    const targetStatus = body?.status as TwoStageWorkflowStatus;
    const catatan = body?.catatan ? String(body.catatan).trim() : null;

    const statusConfig = getMutasiCabangStatusConfig(targetStatus);
    if (statusConfig.value === 'unknown') {
      return NextResponse.json({ error: 'Status tujuan tidak valid', code: 'INVALID_STATUS' }, { status: 400 });
    }

    const client = await getClient(request);

    const { data: existing, error: existingError } = await client
      .from('pengajuan_mutasi_cabang')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (existingError) {
      console.error('Error fetching pengajuan mutasi cabang:', existingError);
      return NextResponse.json(
        { error: 'Gagal memuat pengajuan mutasi cabang', details: existingError.message },
        { status: 500 },
      );
    }

    if (!existing) {
      return NextResponse.json({ error: 'Pengajuan mutasi cabang tidak ditemukan' }, { status: 404 });
    }

    if (!isValidMutasiCabangTransition(existing.status, targetStatus)) {
      return NextResponse.json(
        {
          error: `Transisi status dari "${existing.status}" ke "${targetStatus}" tidak diizinkan.`,
          code: 'INVALID_TRANSITION',
        },
        { status: 409 },
      );
    }

    // Pemisahan role per tahap (PC vs PP) & cakupan cabang
    const actorBranch = await resolveActorBranch(user.id);
    const roleDecision = evaluateTwoStageWorkflowActor({
      user,
      actorBranch,
      currentStatus: existing.status,
      targetStatus,
      submissionBranch: {
        kode_cabang: existing.kode_cabang_asal,
        nama_cabang: existing.cabang_asal,
      },
    });
    if (!roleDecision.allowed) {
      return unauthorizedResponse(roleDecision.message);
    }

    const now = new Date().toISOString();
    const updatePayload: Record<string, unknown> = {
      status: targetStatus,
      updated_at: now,
    };

    if (targetStatus === 'diverifikasi_pc') {
      updatePayload.diverifikasi_oleh = actorName(user);
      updatePayload.diverifikasi_pada = now;
      updatePayload.catatan_verifikasi = catatan;
    }

    if (targetStatus === 'disetujui_pp' || targetStatus === 'ditolak') {
      updatePayload.diputuskan_oleh = actorName(user);
      updatePayload.diputuskan_pada = now;
      updatePayload.alasan_keputusan = catatan;
    }

    // ── Side-effect atomik saat disetujui_pp: perbarui cabang anggota + anggota_mutasi ──
    let anggotaBefore: Record<string, unknown> | null = null;
    let updatedAnggota: Record<string, unknown> | null = null;

    if (targetStatus === 'disetujui_pp') {
      if (!existing.cabang_tujuan) {
        return NextResponse.json(
          { error: 'Cabang tujuan pada pengajuan mutasi kosong.', code: 'MISSING_TARGET_BRANCH' },
          { status: 400 },
        );
      }

      const { data: currentMember, error: memberFetchErr } = await client
        .from('anggota')
        .select('id, nik, nama_cabang, kode_cabang, tanggal_mutasi, alasan_mutasi, cabang_pengajuan_mutasi, pusat_pengesahan_mutasi')
        .eq('id', existing.anggota_id)
        .is('deleted_at', null)
        .maybeSingle();

      if (memberFetchErr || !currentMember) {
        return NextResponse.json(
          {
            error: 'Data anggota terkait tidak ditemukan atau sudah dihapus.',
            code: 'ANGGOTA_NOT_FOUND',
          },
          { status: 404 },
        );
      }

      anggotaBefore = currentMember;

      const { data: appliedMember, error: memberUpdateErr } = await client
        .from('anggota')
        .update({
          nama_cabang: existing.cabang_tujuan,
          kode_cabang: existing.kode_cabang_tujuan ?? null,
          tanggal_mutasi: existing.tanggal_mulai_mutasi ?? now.slice(0, 10),
          alasan_mutasi: catatan || existing.catatan_pengaju || null,
          cabang_pengajuan_mutasi: existing.cabang_asal ?? currentMember.nama_cabang ?? null,
          pusat_pengesahan_mutasi: actorName(user),
          updated_at: now,
        })
        .eq('id', existing.anggota_id)
        .is('deleted_at', null)
        .select('id, nik, nama_cabang, kode_cabang, tanggal_mutasi, alasan_mutasi, updated_at')
        .single();

      if (memberUpdateErr || !appliedMember) {
        console.error('Error updating anggota cabang on mutasi approval:', memberUpdateErr);
        return NextResponse.json(
          {
            error: 'Gagal memperbarui cabang anggota. Persetujuan mutasi dibatalkan, silakan coba lagi.',
            details: memberUpdateErr?.message,
            code: 'CABANG_SYNC_FAILED',
          },
          { status: 502 },
        );
      }
      updatedAnggota = appliedMember;
    }

    // Optimistic lock: hanya update jika status belum berubah
    const { data, error } = await client
      .from('pengajuan_mutasi_cabang')
      .update(updatePayload)
      .eq('id', id)
      .eq('status', existing.status)
      .select()
      .maybeSingle();

    if (error || !data) {
      // Rollback cabang anggota bila status pengajuan gagal/konflik diperbarui
      if (targetStatus === 'disetujui_pp' && anggotaBefore) {
        await client
          .from('anggota')
          .update({
            nama_cabang: anggotaBefore.nama_cabang,
            kode_cabang: anggotaBefore.kode_cabang,
            tanggal_mutasi: anggotaBefore.tanggal_mutasi,
            alasan_mutasi: anggotaBefore.alasan_mutasi,
            cabang_pengajuan_mutasi: anggotaBefore.cabang_pengajuan_mutasi,
            pusat_pengesahan_mutasi: anggotaBefore.pusat_pengesahan_mutasi,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existing.anggota_id);
      }

      if (!error && !data) {
        return NextResponse.json(
          {
            error: 'Status pengajuan sudah berubah oleh pengguna lain. Muat ulang halaman dan coba lagi.',
            code: 'CONFLICT',
          },
          { status: 409 },
        );
      }

      console.error('Error updating pengajuan mutasi cabang:', error);
      return NextResponse.json(
        { error: 'Gagal memperbarui status pengajuan', details: error?.message },
        { status: 500 },
      );
    }

    // Catat riwayat append-only ke anggota_mutasi setelah keduanya konsisten
    if (targetStatus === 'disetujui_pp' && anggotaBefore && updatedAnggota) {
      await recordMutasiIfCabangChanged(
        {
          before: anggotaBefore,
          after: updatedAnggota,
          diajukanOleh: existing.diajukan_oleh ?? null,
          disetujuiOleh: user.id,
          alasan: catatan || existing.catatan_pengaju || null,
        },
        client,
      );
    }

    return NextResponse.json({
      data,
      message:
        targetStatus === 'disetujui_pp'
          ? 'Mutasi cabang disetujui dan cabang anggota berhasil diperbarui.'
          : 'Status pengajuan berhasil diperbarui.',
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Terjadi kesalahan pada server';
    if (message === 'UNAUTHORIZED') return notAuthenticatedResponse();
    if (message === 'FORBIDDEN') {
      return unauthorizedResponse('Anda tidak memiliki akses untuk memperbarui status pengajuan');
    }
    console.error('Error in PATCH /api/mutasi-cabang/[id]:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan pada server' }, { status: 500 });
  }
}
