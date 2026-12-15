import { NextRequest, NextResponse } from 'next/server';
import { PERMISSIONS } from '@/lib/rbac';
import {
  notAuthenticatedResponse,
  requirePermission,
  unauthorizedResponse,
} from '@/lib/rbac-server';
import { assertAnggotaCabangScope } from '@/lib/server/anggota-service';
import { supabaseAdmin } from '@/lib/supabase-storage';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requirePermission(PERMISSIONS.VIEW_KEANGGOTAAN);

    // S1: baca data bisnis memakai service-role client (authorization di atas).
    if (!supabaseAdmin) {
      return NextResponse.json(
        { error: 'Supabase admin client tidak dikonfigurasi' },
        { status: 503 },
      );
    }

    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const documentType = searchParams.get('type');

    if (!documentType) {
      return NextResponse.json(
        { error: 'Document type is required' },
        { status: 400 },
      );
    }

    // Valid document types
    const validDocumentTypes = ['e_ktp', 'kartu_keluarga', 'npwp', 'nomor_sk_pensiun'];
    if (!validDocumentTypes.includes(documentType)) {
      return NextResponse.json(
        { error: 'Invalid document type' },
        { status: 400 },
      );
    }

    // Fetch anggota data + cabang untuk validasi scope (H1)
    const { data: anggota, error } = await supabaseAdmin
      .from('anggota')
      .select(`kode_cabang, nama_cabang, ${documentType}`)
      .eq('id', id)
      .is('deleted_at', null)
      .single();

    if (error || !anggota) {
      return NextResponse.json(
        { error: 'Anggota tidak ditemukan' },
        { status: 404 },
      );
    }

    const anggotaRecord = anggota as unknown as Record<string, string | null>;
    const scope = await assertAnggotaCabangScope(user, {
      kode_cabang: anggotaRecord.kode_cabang,
      nama_cabang: anggotaRecord.nama_cabang,
    });
    if (!scope.allowed) return scope.error;

    const documentValue = anggotaRecord[documentType];

    if (!documentValue) {
      return NextResponse.json(
        { error: 'Document not available for this member' },
        { status: 404 },
      );
    }

    return NextResponse.json({
      documentType,
      documentNumber: documentValue,
      anggotaId: id,
      generatedAt: new Date().toISOString(),
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Terjadi kesalahan pada server';
    if (message === 'UNAUTHORIZED') return notAuthenticatedResponse();
    if (message === 'FORBIDDEN') {
      return unauthorizedResponse('Anda tidak memiliki akses ke dokumen anggota');
    }
    console.error('Error in GET /api/anggota/[id]/documents:', error);
    return NextResponse.json(
      { error: 'Terjadi kesalahan pada server', details: message },
      { status: 500 },
    );
  }
}
