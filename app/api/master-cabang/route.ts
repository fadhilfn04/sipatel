import { NextRequest, NextResponse } from 'next/server';
import { getActorClient } from '@/lib/supabase-actor';
import { supabaseAdmin } from '@/lib/supabase-storage';
import { requirePermission, requireAnyPermission, notAuthenticatedResponse, unauthorizedResponse } from '@/lib/rbac-server';
import { PERMISSIONS } from '@/lib/rbac';
import { CreateMasterCabangInput } from '@/lib/supabase';

// GET /api/master-cabang - Get all active branch master data
export async function GET(request: NextRequest) {
  try {
    // Allow access for users who can view Keanggotaan, Dana Kematian, or Dana Sosial
    await requireAnyPermission([
      PERMISSIONS.VIEW_KEANGGOTAAN,
      PERMISSIONS.MANAGE_KEANGGOTAAN,
      PERMISSIONS.ACCESS_DANA_KEMATIAN,
      PERMISSIONS.ACCESS_DANA_SOCIAL,
    ]);

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const includeInactive = searchParams.get('include_inactive') === 'true';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '100');
    const offset = (page - 1) * limit;

    // S1: baca data bisnis memakai service-role client (authorization di atas).
    if (!supabaseAdmin) {
      return NextResponse.json(
        { error: 'Supabase admin client tidak dikonfigurasi' },
        { status: 503 },
      );
    }

    let query = supabaseAdmin
      .from('master_cabang')
      .select('*', { count: 'exact' });

    // Search filter
    if (search) {
      query = query.or(`kode_cabang.ilike.%${search}%,nama_cabang.ilike.%${search}%`);
    }

    // Only active branches by default
    if (!includeInactive) {
      query = query.eq('is_active', true);
    }

    const { data: cabang, error, count } = await query
      .order('nama_cabang', { ascending: true })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error('Error fetching master_cabang:', error);
      return NextResponse.json(
        { error: 'Failed to fetch cabang data', details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      data: cabang || [],
      pagination: {
        total: count || 0,
        page,
        limit,
        totalPages: Math.ceil((count || 0) / limit),
      },
    });
  } catch (error: any) {
    console.error('Error in GET /api/master-cabang:', error);

    if (error.message === 'UNAUTHORIZED') {
      return notAuthenticatedResponse();
    }
    if (error.message === 'FORBIDDEN') {
      return unauthorizedResponse('Anda tidak memiliki akses untuk melihat data cabang');
    }

    return NextResponse.json(
      { error: 'Terjadi kesalahan pada server', details: error.message },
      { status: 500 }
    );
  }
}

// POST /api/master-cabang - Create new branch master record
export async function POST(request: NextRequest) {
  try {
    // Require manage permission
    const user = await requirePermission(PERMISSIONS.MANAGE_KEANGGOTAAN);

    // Client dengan header aktor — audit_log mencatat pelaku + created_by.
    const supabase = await getActorClient({ request });

    const body: CreateMasterCabangInput = await request.json();

    // Validate required fields
    if (!body.kode_cabang || !body.nama_cabang) {
      return NextResponse.json(
        { error: 'Field kode_cabang and nama_cabang are required' },
        { status: 400 }
      );
    }

    // Check for duplicate kode_cabang
    const { data: existing } = await supabase
      .from('master_cabang')
      .select('id')
      .eq('kode_cabang', body.kode_cabang)
      .single();

    if (existing) {
      return NextResponse.json(
        { error: `Kode cabang '${body.kode_cabang}' already exists` },
        { status: 409 }
      );
    }

    const { data: newCabang, error } = await supabase
      .from('master_cabang')
      .insert([{
        kode_cabang: body.kode_cabang,
        nama_cabang: body.nama_cabang,
        kelas_cabang: body.kelas_cabang || null,
        area_regional: body.area_regional || null,
        area_witel: body.area_witel || null,
        is_active: body.is_active !== undefined ? body.is_active : true,
        // Kolom audit (migration 021) — sebelumnya selalu NULL.
        created_by: user.id,
        updated_by: user.id,
      }])
      .select()
      .single();

    if (error) {
      console.error('Error creating master_cabang:', error);
      return NextResponse.json(
        { error: 'Failed to create cabang', details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      data: newCabang,
      message: 'Cabang berhasil ditambahkan',
    }, { status: 201 });

  } catch (error: any) {
    console.error('Error in POST /api/master-cabang:', error);

    if (error.message === 'UNAUTHORIZED') {
      return notAuthenticatedResponse();
    }
    if (error.message === 'FORBIDDEN') {
      return unauthorizedResponse('Anda tidak memiliki akses untuk menambah data cabang');
    }

    return NextResponse.json(
      { error: 'Terjadi kesalahan pada server', details: error.message },
      { status: 500 }
    );
  }
}