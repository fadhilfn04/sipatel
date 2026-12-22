import { NextRequest, NextResponse } from 'next/server';
import { getActorClient } from '@/lib/supabase-actor';
import { supabaseAdmin } from '@/lib/supabase-storage';
import { guardPermissions } from '@/lib/api-guard';
import { PERMISSIONS } from '@/lib/rbac';
import { assertAnggotaCabangScope } from '@/lib/server/anggota-service';

// GET /api/nik-master - Get all NIK master records
export async function GET(request: NextRequest) {
  try {
    const guard = await guardPermissions([
      PERMISSIONS.VIEW_KEANGGOTAAN,
      PERMISSIONS.ACCESS_KEANGGOTAAN,
      PERMISSIONS.MANAGE_KEANGGOTAAN,
    ]);
    if (guard.error) return guard.error;

    // S1: baca data bisnis memakai service-role client (authorization di atas).
    if (!supabaseAdmin) {
      return NextResponse.json(
        { error: 'Supabase admin client tidak dikonfigurasi' },
        { status: 503 },
      );
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const offset = (page - 1) * limit;

    let query = supabaseAdmin
      .from('nik_master')
      .select('*', { count: 'exact' });

    // Search filter
    if (search) {
      query = query.ilike('nik', `%${search}%`);
    }

    // Get paginated data
    const { data: nikMasters, error, count } = await query
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error('Error fetching nik_master:', error);
      return NextResponse.json(
        { error: 'Failed to fetch NIK master data', details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      data: nikMasters || [],
      pagination: {
        total: count || 0,
        page,
        limit,
        totalPages: Math.ceil((count || 0) / limit),
      },
    });
  } catch (error) {
    console.error('Unexpected error in GET /api/nik-master:', error);
    return NextResponse.json(
      { error: 'Terjadi kesalahan pada server' },
      { status: 500 }
    );
  }
}

// POST /api/nik-master - Create new NIK master (when pensioner passes away)
export async function POST(request: NextRequest) {
  const guard = await guardPermissions(
    [PERMISSIONS.MANAGE_KEANGGOTAAN],
    'Anda tidak memiliki akses untuk membuat data NIK',
  );
  if (guard.error) return guard.error;
  // Client dengan header aktor — audit_log mencatat pelaku pewarisan NIK.
  const supabase = await getActorClient({ request });

  try {
    const body = await request.json();
    const nik = typeof body.nik === 'string' ? body.nik.trim() : '';
    const reuseIfExists = Boolean(body.reuse_if_exists);

    // Validate required fields
    if (!nik) {
      return NextResponse.json(
        { error: 'NIK wajib diisi' },
        { status: 400 }
      );
    }

    // Verify original anggota exists, is deceased, and within actor's cabang scope
    const { data: anggota } = await supabase
      .from('anggota')
      .select('id, nik, status_anggota, kode_cabang, nama_cabang')
      .eq('nik', nik)
      .is('deleted_at', null)
      .single();

    if (!anggota) {
      return NextResponse.json(
        { error: 'Anggota dengan NIK tersebut tidak ditemukan' },
        { status: 404 }
      );
    }

    const scope = await assertAnggotaCabangScope(guard.user, anggota);
    if (!scope.allowed) return scope.error;

    if (anggota.status_anggota !== 'meninggal') {
      return NextResponse.json(
        { error: 'Pewarisan NIK hanya diizinkan untuk anggota berstatus meninggal' },
        { status: 400 }
      );
    }

    // Check if NIK master already exists
    const { data: existingNik } = await supabase
      .from('nik_master')
      .select('*')
      .eq('nik', nik)
      .maybeSingle();

    if (existingNik) {
      if (reuseIfExists) {
        return NextResponse.json({
          data: existingNik,
          message: 'NIK master sudah tersedia dan digunakan kembali',
        });
      }
      return NextResponse.json(
        { error: 'NIK master already exists' },
        { status: 409 }
      );
    }

    // Create new NIK master
    const { data: newNikMaster, error } = await supabase
      .from('nik_master')
      .insert([{ nik }])
      .select()
      .single();

    if (error) {
      console.error('Error creating NIK master:', error);
      return NextResponse.json(
        { error: 'Failed to create NIK master', details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      data: newNikMaster,
      message: 'NIK master berhasil dibuat',
    }, { status: 201 });

  } catch (error) {
    console.error('Unexpected error in POST /api/nik-master:', error);
    return NextResponse.json(
      { error: 'Terjadi kesalahan pada server' },
      { status: 500 }
    );
  }
}
