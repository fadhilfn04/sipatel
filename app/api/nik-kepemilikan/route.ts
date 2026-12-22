import { NextRequest, NextResponse } from 'next/server';
import { getActorClient } from '@/lib/supabase-actor';
import { supabaseAdmin } from '@/lib/supabase-storage';
import { guardPermissions } from '@/lib/api-guard';
import { PERMISSIONS } from '@/lib/rbac';
import { assertAnggotaCabangScope } from '@/lib/server/anggota-service';

const VALID_HUBUNGAN = ['istri', 'suami', 'anak_1', 'anak_2', 'anak_3'] as const;
const VALID_STATUS = ['aktif', 'non_aktif', 'meninggal', 'dicabut'] as const;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const KEPEMILIKAN_SELECT = `
  *,
  nik_master (
    nik
  ),
  pewaris_anggota:anggota!nik_kepemilikan_pewaris_anggota_id_fkey (
    id,
    nama_anggota,
    nik
  ),
  ahli_waris_anggota:anggota!nik_kepemilikan_ahli_waris_anggota_id_fkey (
    id,
    nama_anggota,
    nik
  )
`;

// GET /api/nik-kepemilikan - Get all NIK kepemilikan records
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
    const nikId = searchParams.get('nik_id');
    const anggotaId = searchParams.get('anggota_id');
    const isCurrent = searchParams.get('is_current');
    const status = searchParams.get('status');
    const search = (searchParams.get('search') || '').trim();
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const offset = (page - 1) * limit;

    let query = supabaseAdmin
      .from('nik_kepemilikan')
      .select(KEPEMILIKAN_SELECT, { count: 'exact' });

    // Filters
    if (nikId) {
      query = query.eq('nik_id', nikId);
    }
    if (anggotaId) {
      query = query.eq('anggota_id', anggotaId);
    }
    if (isCurrent === 'true') {
      query = query.eq('is_current', true);
    }
    if (status && status !== 'all' && VALID_STATUS.includes(status as any)) {
      query = query.eq('status', status);
    }
    if (search) {
      // Cari berdasarkan nama ahli waris atau NIK pada nik_master
      const { data: matchedMasters } = await supabaseAdmin
        .from('nik_master')
        .select('id')
        .ilike('nik', `%${search}%`);
      const matchedIds = (matchedMasters || []).map((m) => m.id);
      if (matchedIds.length > 0) {
        query = query.or(
          `anggota_id.ilike.%${search}%,nik_id.in.(${matchedIds.join(',')})`,
        );
      } else {
        query = query.ilike('anggota_id', `%${search}%`);
      }
    }

    // Get paginated data
    const { data: kepemilikan, error, count } = await query
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error('Error fetching nik_kepemilikan:', error);
      return NextResponse.json(
        { error: 'Failed to fetch NIK kepemilikan data', details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      data: kepemilikan || [],
      pagination: {
        total: count || 0,
        page,
        limit,
        totalPages: Math.ceil((count || 0) / limit),
      },
    });
  } catch (error) {
    console.error('Unexpected error in GET /api/nik-kepemilikan:', error);
    return NextResponse.json(
      { error: 'Terjadi kesalahan pada server' },
      { status: 500 }
    );
  }
}

// POST /api/nik-kepemilikan - Create new NIK kepemilikan (assign NIK to heir)
export async function POST(request: NextRequest) {
  const guard = await guardPermissions(
    [PERMISSIONS.MANAGE_KEANGGOTAAN],
    'Anda tidak memiliki akses untuk mengubah kepemilikan NIK',
  );
  if (guard.error) return guard.error;
  // Client dengan header aktor — audit_log mencatat pelaku pewarisan NIK.
  const supabase = await getActorClient({ request });

  try {
    const body = await request.json();
    const nikId = typeof body.nik_id === 'string' ? body.nik_id.trim() : '';
    let anggotaId =
      typeof body.anggota_id === 'string' ? body.anggota_id.trim() : '';
    const pewarisAnggotaIdInput =
      typeof body.pewaris_anggota_id === 'string' && body.pewaris_anggota_id.trim()
        ? body.pewaris_anggota_id.trim()
        : null;
    const ahliWarisAnggotaId =
      typeof body.ahli_waris_anggota_id === 'string' && body.ahli_waris_anggota_id.trim()
        ? body.ahli_waris_anggota_id.trim()
        : null;
    const tanggalMulai =
      typeof body.tanggal_mulai === 'string' ? body.tanggal_mulai.trim() : '';
    const hubungan =
      typeof body.hubungan === 'string' ? body.hubungan.trim() : '';
    const status =
      typeof body.status === 'string' && body.status.trim()
        ? body.status.trim()
        : 'aktif';
    const isCurrent = body.is_current !== undefined ? Boolean(body.is_current) : true;

    // Validate UUID FK opsional
    if (pewarisAnggotaIdInput && !UUID_REGEX.test(pewarisAnggotaIdInput)) {
      return NextResponse.json(
        { error: 'pewaris_anggota_id tidak valid' },
        { status: 400 }
      );
    }
    if (ahliWarisAnggotaId && !UUID_REGEX.test(ahliWarisAnggotaId)) {
      return NextResponse.json(
        { error: 'ahli_waris_anggota_id tidak valid' },
        { status: 400 }
      );
    }

    // Jika ahli waris ditautkan ke record anggota, validasi keberadaannya & ambil nama snapshot
    if (ahliWarisAnggotaId) {
      const { data: ahliWarisRecord } = await supabase
        .from('anggota')
        .select('id, nama_anggota')
        .eq('id', ahliWarisAnggotaId)
        .is('deleted_at', null)
        .maybeSingle();

      if (!ahliWarisRecord) {
        return NextResponse.json(
          { error: 'Data anggota ahli waris tidak ditemukan' },
          { status: 404 }
        );
      }

      if (!anggotaId) {
        anggotaId = ahliWarisRecord.nama_anggota;
      }
    }

    // Validate required fields
    if (!nikId || !anggotaId || !tanggalMulai) {
      return NextResponse.json(
        { error: 'nik_id, anggota_id, dan tanggal_mulai wajib diisi' },
        { status: 400 }
      );
    }

    if (anggotaId.length < 2 || anggotaId.length > 255) {
      return NextResponse.json(
        { error: 'Nama ahli waris harus 2–255 karakter' },
        { status: 400 }
      );
    }

    if (!ISO_DATE_REGEX.test(tanggalMulai)) {
      return NextResponse.json(
        { error: 'Format tanggal_mulai harus YYYY-MM-DD' },
        { status: 400 }
      );
    }

    const today = new Date().toISOString().slice(0, 10);
    if (tanggalMulai > today) {
      return NextResponse.json(
        { error: 'Tanggal mulai tidak boleh di masa depan' },
        { status: 400 }
      );
    }

    if (hubungan && !VALID_HUBUNGAN.includes(hubungan as any)) {
      return NextResponse.json(
        { error: 'Hubungan ahli waris tidak valid' },
        { status: 400 }
      );
    }

    if (!VALID_STATUS.includes(status as any)) {
      return NextResponse.json(
        { error: 'Status kepemilikan tidak valid' },
        { status: 400 }
      );
    }

    // Pastikan nik_master ada & periksa scope cabang + status meninggal anggota asli
    const { data: nikMaster } = await supabase
      .from('nik_master')
      .select('id, nik')
      .eq('id', nikId)
      .maybeSingle();

    if (!nikMaster) {
      return NextResponse.json(
        { error: 'NIK master tidak ditemukan' },
        { status: 404 }
      );
    }

    const { data: anggotaAsli } = await supabase
      .from('anggota')
      .select('id, nik, status_anggota, kode_cabang, nama_cabang')
      .eq('nik', nikMaster.nik)
      .is('deleted_at', null)
      .maybeSingle();

    if (anggotaAsli) {
      const scope = await assertAnggotaCabangScope(guard.user, anggotaAsli);
      if (!scope.allowed) return scope.error;

      if (anggotaAsli.status_anggota !== 'meninggal') {
        return NextResponse.json(
          { error: 'Pewarisan NIK hanya diizinkan untuk anggota berstatus meninggal' },
          { status: 400 }
        );
      }
    }

    // Jika kepemilikan baru menjadi aktif saat ini, tutup kepemilikan aktif sebelumnya
    if (isCurrent) {
      await supabase
        .from('nik_kepemilikan')
        .update({
          is_current: false,
          tanggal_selesai: tanggalMulai,
          status: 'non_aktif',
        })
        .eq('nik_id', nikId)
        .eq('is_current', true)
        .eq('status', 'aktif');

      // Fallback untuk baris is_current yang statusnya bukan 'aktif' (mis. 'meninggal')
      await supabase
        .from('nik_kepemilikan')
        .update({
          is_current: false,
          tanggal_selesai: tanggalMulai,
        })
        .eq('nik_id', nikId)
        .eq('is_current', true);
    }

    const resolvedPewarisId = pewarisAnggotaIdInput || anggotaAsli?.id || null;

    // Create new NIK kepemilikan
    const { data: newKepemilikan, error } = await supabase
      .from('nik_kepemilikan')
      .insert([{
        nik_id: nikId,
        anggota_id: anggotaId,
        pewaris_anggota_id: resolvedPewarisId,
        ahli_waris_anggota_id: ahliWarisAnggotaId,
        hubungan: hubungan || null,
        status,
        tanggal_mulai: tanggalMulai,
        tanggal_selesai: body.tanggal_selesai || null,
        is_current: isCurrent,
      }])
      .select(KEPEMILIKAN_SELECT)
      .single();

    if (error) {
      console.error('Error creating NIK kepemilikan:', error);
      return NextResponse.json(
        { error: 'Failed to create NIK kepemilikan', details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      data: newKepemilikan,
      message: 'NIK berhasil diwariskan kepada ' + anggotaId,
    }, { status: 201 });

  } catch (error) {
    console.error('Unexpected error in POST /api/nik-kepemilikan:', error);
    return NextResponse.json(
      { error: 'Terjadi kesalahan pada server' },
      { status: 500 }
    );
  }
}
