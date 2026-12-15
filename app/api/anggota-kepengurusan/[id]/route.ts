import { NextRequest, NextResponse } from 'next/server';
import { getActorClient } from '@/lib/supabase-actor';
import {
  requireAnyPermission,
  notAuthenticatedResponse,
  unauthorizedResponse,
} from '@/lib/rbac-server';
import {
  KEPENGURUSAN_MANAGE_PERMISSIONS,
  KEPENGURUSAN_VIEW_PERMISSIONS,
} from '@/lib/rbac';
import {
  evaluateTwoStageWorkflowActor,
  type TwoStageWorkflowStatus,
} from '@/lib/server/anggota-scope';
import {
  assertAnggotaCabangScope,
  resolveActorBranch,
} from '@/lib/server/anggota-service';
import {
  getKepengurusanStatusConfig,
  isValidKepengurusanTransition,
} from '@/lib/workflow/kepengurusan-status';
import {
  KEPENGURUSAN_WITH_ANGGOTA_SELECT,
  applyKepengurusanApproval,
} from '@/lib/server/kepengurusan-service';

async function getClient(request?: NextRequest) {
  // Client dengan header aktor — audit_log mencatat pelaku (migration 036).
  return getActorClient({ request });
}

function actorName(user: { name?: string | null; email?: string | null; id: string }): string {
  return user.name || user.email || user.id;
}

/**
 * GET /api/anggota-kepengurusan/[id]
 *
 * Detail pengajuan perubahan kepengurusan — pengurus/admin.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireAnyPermission([...KEPENGURUSAN_VIEW_PERMISSIONS]);

    const { id } = await context.params;
    const client = await getClient(request);

    const { data, error } = await client
      .from('anggota_kepengurusan')
      .select(KEPENGURUSAN_WITH_ANGGOTA_SELECT)
      .eq('id', id)
      .is('deleted_at', null)
      .maybeSingle();

    if (error) {
      console.error('Error fetching anggota_kepengurusan:', error);
      return NextResponse.json(
        { error: 'Gagal mengambil detail perubahan kepengurusan', details: error.message },
        { status: 500 },
      );
    }
    if (!data) {
      return NextResponse.json({ error: 'Perubahan kepengurusan tidak ditemukan' }, { status: 404 });
    }

    const scope = await assertAnggotaCabangScope(user, {
      kode_cabang: data.kode_cabang,
      nama_cabang: data.nama_cabang,
    });
    if (!scope.allowed) return scope.error;

    return NextResponse.json({ data });
  } catch (error: any) {
    if (error.message === 'UNAUTHORIZED') return notAuthenticatedResponse();
    if (error.message === 'FORBIDDEN') {
      return unauthorizedResponse('Anda tidak memiliki akses ke perubahan kepengurusan');
    }
    console.error('Error in GET /api/anggota-kepengurusan/[id]:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan pada server' }, { status: 500 });
  }
}

/**
 * PATCH /api/anggota-kepengurusan/[id]
 *
 * Verifikasi PC / keputusan PP / pembatalan.
 * body: { status: 'diverifikasi_pc'|'disetujui_pp'|'ditolak'|'dibatalkan', catatan? }
 *
 * Saat transisi ke 'disetujui_pp': tutup jabatan lama + sinkron posisi anggota
 * (via applyKepengurusanApproval — dengan rollback bila gagal).
 */
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireAnyPermission([...KEPENGURUSAN_MANAGE_PERMISSIONS]);

    const { id } = await context.params;
    const body = await request.json();
    const targetStatus = body?.status;
    const catatan = body?.catatan ? String(body.catatan).trim() : null;

    const statusConfig = getKepengurusanStatusConfig(targetStatus);
    if (statusConfig.value === 'unknown') {
      return NextResponse.json(
        { error: 'Status tujuan tidak valid', code: 'INVALID_STATUS' },
        { status: 400 },
      );
    }

    const client = await getClient(request);

    const { data: existing, error: existingError } = await client
      .from('anggota_kepengurusan')
      .select('*')
      .eq('id', id)
      .is('deleted_at', null)
      .maybeSingle();

    if (existingError) {
      console.error('Error fetching anggota_kepengurusan:', existingError);
      return NextResponse.json(
        { error: 'Gagal memuat perubahan kepengurusan', details: existingError.message },
        { status: 500 },
      );
    }
    if (!existing) {
      return NextResponse.json({ error: 'Perubahan kepengurusan tidak ditemukan' }, { status: 404 });
    }

    if (!isValidKepengurusanTransition(existing.status, targetStatus)) {
      return NextResponse.json(
        {
          error: `Transisi status dari "${existing.status}" ke "${targetStatus}" tidak diizinkan.`,
          code: 'INVALID_TRANSITION',
        },
        { status: 409 },
      );
    }

    // Pemisahan role per tahap (PC vs PP) & cakupan cabang (H2)
    const actorBranch = await resolveActorBranch(user.id);
    const roleDecision = evaluateTwoStageWorkflowActor({
      user,
      actorBranch,
      currentStatus: existing.status,
      targetStatus: targetStatus as TwoStageWorkflowStatus,
      submissionBranch: {
        kode_cabang: existing.kode_cabang,
        nama_cabang: existing.nama_cabang,
      },
    });
    if (!roleDecision.allowed) {
      return unauthorizedResponse(roleDecision.message);
    }

    const now = new Date().toISOString();

    // ── Persetujuan: tutup jabatan lama + sync posisi ──
    if (targetStatus === 'disetujui_pp') {
      const applied = await applyKepengurusanApproval({
        id,
        anggotaId: existing.anggota_id,
        jabatan: existing.jabatan,
        tanggalMulai: existing.tanggal_mulai,
        decidedBy: actorName(user),
        catatanKeputusan: catatan,
      }, client);

      if (!applied.ok) {
        const statusCode = applied.code === 'CONFLICT' ? 409 : 502;
        return NextResponse.json(
          {
            error:
              applied.code === 'CONFLICT'
                ? applied.error
                : 'Gagal menerapkan persetujuan kepengurusan. Silakan coba lagi.',
            details: applied.error,
            code: applied.code || 'APPLY_FAILED',
          },
          { status: statusCode },
        );
      }

      const { data: updated } = await client
        .from('anggota_kepengurusan')
        .select(KEPENGURUSAN_WITH_ANGGOTA_SELECT)
        .eq('id', id)
        .maybeSingle();

      return NextResponse.json({
        data: updated,
        message: 'Perubahan kepengurusan disetujui dan diterapkan.',
      });
    }

    // ── Verifikasi / tolak / batalkan: update status langsung ──
    const updatePayload: Record<string, unknown> = {
      status: targetStatus,
      updated_at: now,
    };

    if (targetStatus === 'diverifikasi_pc') {
      updatePayload.diverifikasi_oleh = actorName(user);
      updatePayload.diverifikasi_pada = now;
      updatePayload.catatan_verifikasi = catatan;
    }

    if (targetStatus === 'ditolak') {
      updatePayload.diputuskan_oleh = actorName(user);
      updatePayload.diputuskan_pada = now;
      updatePayload.alasan_keputusan = catatan;
    }

    if (targetStatus === 'dibatalkan') {
      updatePayload.alasan_keputusan = catatan;
    }

    const { data, error } = await client
      .from('anggota_kepengurusan')
      .update(updatePayload)
      .eq('id', id)
      .eq('status', existing.status)
      .select(KEPENGURUSAN_WITH_ANGGOTA_SELECT)
      .maybeSingle();

    if (error) {
      console.error('Error updating anggota_kepengurusan:', error);
      return NextResponse.json(
        { error: 'Gagal memperbarui status pengajuan', details: error.message },
        { status: 500 },
      );
    }
    if (!data) {
      return NextResponse.json(
        {
          error: 'Status pengajuan sudah berubah oleh pengguna lain. Muat ulang halaman dan coba lagi.',
          code: 'CONFLICT',
        },
        { status: 409 },
      );
    }

    return NextResponse.json({ data, message: 'Status pengajuan berhasil diperbarui.' });
  } catch (error: any) {
    if (error.message === 'UNAUTHORIZED') return notAuthenticatedResponse();
    if (error.message === 'FORBIDDEN') {
      return unauthorizedResponse('Anda tidak memiliki akses untuk memperbarui status pengajuan');
    }
    console.error('Error in PATCH /api/anggota-kepengurusan/[id]:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan pada server' }, { status: 500 });
  }
}
