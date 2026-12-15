import { NextRequest, NextResponse } from 'next/server';
import { guardPermissions } from '@/lib/api-guard';
import { PERMISSIONS } from '@/lib/rbac';
import { getActorClient } from '@/lib/supabase-actor';

// PUT /api/laporan-periode-dakem/[id] - Update (upload file, add catatan)
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const guard = await guardPermissions(
      [PERMISSIONS.MANAGE_LAPORAN, PERMISSIONS.MANAGE_DANA_KEMATIAN, PERMISSIONS.DAKEM_MANAGE_PC, PERMISSIONS.DAKEM_VERIFY_PP],
      'Anda tidak memiliki akses untuk mengubah laporan periode',
    );
    if (guard.error) return guard.error;

    const { id } = await params;
    const body = await request.json();
    const client = await getActorClient({ request });

    const patch: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (body.file_laporan !== undefined) patch['file_laporan'] = body.file_laporan;
    if (body.catatan !== undefined) patch['catatan'] = body.catatan;

    const { data, error } = await client
      .from('laporan_periode_dakem')
      .update(patch)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data });
  } catch {
    return NextResponse.json(
      { error: 'Terjadi kesalahan pada server' },
      { status: 500 },
    );
  }
}

// DELETE /api/laporan-periode-dakem/[id]
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const guard = await guardPermissions(
      [PERMISSIONS.MANAGE_LAPORAN, PERMISSIONS.MANAGE_DANA_KEMATIAN, PERMISSIONS.DAKEM_MANAGE_PC, PERMISSIONS.DAKEM_VERIFY_PP],
      'Anda tidak memiliki akses untuk menghapus laporan periode',
    );
    if (guard.error) return guard.error;

    const { id } = await params;
    const client = await getActorClient({ request });

    const { error } = await client
      .from('laporan_periode_dakem')
      .delete()
      .eq('id', id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ message: 'Laporan berhasil dihapus' });
  } catch {
    return NextResponse.json(
      { error: 'Terjadi kesalahan pada server' },
      { status: 500 },
    );
  }
}
