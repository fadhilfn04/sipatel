import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-storage';
import { guardPermissions } from '@/lib/api-guard';
import { PERMISSIONS } from '@/lib/rbac';
import { assertAnggotaCabangScope } from '@/lib/server/anggota-service';

// GET /api/anggota/[id]/pewarisan - Get inheritance history for an anggota
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const guard = await guardPermissions([
      PERMISSIONS.VIEW_KEANGGOTAAN,
      PERMISSIONS.ACCESS_KEANGGOTAAN,
      PERMISSIONS.MANAGE_KEANGGOTAAN,
    ], 'Anda tidak memiliki akses ke data pewarisan NIK');
    if (guard.error) return guard.error;

    // S1: baca data bisnis memakai service-role client (authorization di atas).
    if (!supabaseAdmin) {
      return NextResponse.json(
        { error: 'Supabase admin client tidak dikonfigurasi' },
        { status: 503 },
      );
    }

    const { id } = await context.params;

    // First, get the anggota's NIK + cabang untuk validasi scope (H1)
    const { data: anggota, error: anggotaError } = await supabaseAdmin
      .from('anggota')
      .select('nik, kode_cabang, nama_cabang')
      .eq('id', id)
      .is('deleted_at', null)
      .single();

    if (anggotaError || !anggota) {
      console.error('Error fetching anggota:', anggotaError);
      return NextResponse.json(
        { error: 'Anggota tidak ditemukan' },
        { status: 404 }
      );
    }

    const scope = await assertAnggotaCabangScope(guard.user, anggota);
    if (!scope.allowed) return scope.error;

    // Find the nik_master with this NIK
    const { data: nikMaster, error: nikMasterError } = await supabaseAdmin
      .from('nik_master')
      .select('id')
      .eq('nik', anggota.nik)
      .single();

    if (nikMasterError) {
      // No NIK master found means this NIK hasn't been inherited yet
      return NextResponse.json({
        data: [],
        message: 'No inheritance data found for this NIK',
      });
    }

    // Get all nik_kepemilikan for this nik_master
    const { data: kepemilikan, error: kepemilikanError } = await supabaseAdmin
      .from('nik_kepemilikan')
      .select(`
        *,
        nik_master (
          nik
        )
      `)
      .eq('nik_id', nikMaster.id)
      .order('created_at', { ascending: false });

    if (kepemilikanError) {
      console.error('Error fetching kepemilikan:', kepemilikanError);
      return NextResponse.json(
        { error: 'Failed to fetch inheritance data', details: kepemilikanError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      data: kepemilikan || [],
      message: 'Inheritance data fetched successfully',
    });

  } catch (error) {
    console.error('Unexpected error in GET /api/anggota/[id]/pewarisan:', error);
    return NextResponse.json(
      { error: 'Terjadi kesalahan pada server' },
      { status: 500 }
    );
  }
}
