import { NextRequest, NextResponse } from 'next/server';
import { guardPermissions } from '@/lib/api-guard';
import { PERMISSIONS } from '@/lib/rbac';
import type { CreateLaporanPeriodeDakemInput } from '@/lib/supabase';
import { getActorClient } from '@/lib/supabase-actor';
import { supabaseAdmin } from '@/lib/supabase-storage';

// GET /api/laporan-periode-dakem - List all period reports
export async function GET(request: NextRequest) {
  try {
    const guard = await guardPermissions(
      [
        PERMISSIONS.ACCESS_DANA_KEMATIAN,
        PERMISSIONS.MANAGE_DANA_KEMATIAN,
        PERMISSIONS.DAKEM_MANAGE_PC,
        PERMISSIONS.DAKEM_VERIFY_PP,
        PERMISSIONS.ACCESS_KEUANGAN,
        PERMISSIONS.MANAGE_LAPORAN,
      ],
      'Anda tidak memiliki akses ke laporan periode Dana Kematian',
    );
    if (guard.error) return guard.error;

    if (!supabaseAdmin) {
      return NextResponse.json(
        { error: 'Supabase admin client tidak dikonfigurasi' },
        { status: 503 },
      );
    }

    const searchParams = request.nextUrl.searchParams;
    const cabang = searchParams.get('cabang') || '';
    const periode = searchParams.get('periode') || '';

    let query = supabaseAdmin
      .from('laporan_periode_dakem')
      .select('*')
      .order('periode', { ascending: false });

    if (cabang) query = query.eq('cabang', cabang);
    if (periode) query = query.eq('periode', periode);

    const { data, error } = await query;

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data: data ?? [] });
  } catch {
    return NextResponse.json(
      { error: 'Terjadi kesalahan pada server' },
      { status: 500 },
    );
  }
}

// POST /api/laporan-periode-dakem - Create new period report
export async function POST(request: NextRequest) {
  try {
    const guard = await guardPermissions(
      [
        PERMISSIONS.MANAGE_DANA_KEMATIAN,
        PERMISSIONS.DAKEM_MANAGE_PC,
        PERMISSIONS.DAKEM_VERIFY_PP,
        PERMISSIONS.MANAGE_LAPORAN,
      ],
      'Anda tidak memiliki akses untuk membuat laporan periode Dana Kematian',
    );
    if (guard.error) return guard.error;

    const actor = guard.user;
    const client = await getActorClient({ request });
    const body: CreateLaporanPeriodeDakemInput = await request.json();

    if (!body.periode) {
      return NextResponse.json(
        { error: 'periode wajib diisi' },
        { status: 400 },
      );
    }

    // Prevent duplicate laporan for same periode + cabang
    const { data: existing } = await client
      .from('laporan_periode_dakem')
      .select('id')
      .eq('periode', body.periode)
      .eq('cabang', body.cabang)
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        {
          error: `Laporan periode ${body.periode_label} untuk cabang ${body.cabang} sudah ada.`,
        },
        { status: 409 },
      );
    }

    const { data, error } = await client
      .from('laporan_periode_dakem')
      .insert({
        periode: body.periode,
        periode_label: body.periode_label,
        cabang: body.cabang,
        file_laporan: body.file_laporan ?? null,
        catatan: body.catatan ?? null,
        jumlah_klaim: body.jumlah_klaim,
        total_dana: body.total_dana,
        created_by: actor.name ?? actor.email ?? body.created_by ?? null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: 'Terjadi kesalahan pada server' },
      { status: 500 },
    );
  }
}
