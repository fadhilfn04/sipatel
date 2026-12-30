import { NextRequest, NextResponse } from 'next/server';
import { guardPermissions } from '@/lib/api-guard';
import { PERMISSIONS } from '@/lib/rbac';
import {
  assertAnggotaCabangScope,
  isPusatOrAdminUser,
  resolveActorBranch,
} from '@/lib/server/anggota-service';
import { writeAudit } from '@/lib/server/audit-service';
import { supabaseAdmin } from '@/lib/supabase-storage';

export async function GET(request: NextRequest) {
  const guard = await guardPermissions(
    [PERMISSIONS.MANAGE_KEANGGOTAAN, PERMISSIONS.VIEW_KEANGGOTAAN],
    'Anda tidak memiliki akses ke menu Ketersediaan Iuran',
  );
  if (guard.error) return guard.error;

  if (!supabaseAdmin) {
    return NextResponse.json(
      { error: 'Supabase admin client tidak dikonfigurasi' },
      { status: 503 },
    );
  }

  try {
    const search = (request.nextUrl.searchParams.get('search') || '').trim();
    const limit = Math.min(
      Math.max(parseInt(request.nextUrl.searchParams.get('limit') || '50', 10) || 50, 1),
      200,
    );

    let query = supabaseAdmin
      .from('ketersediaan_iuran')
      .select('*')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (!isPusatOrAdminUser(guard.user)) {
      const branch = await resolveActorBranch(guard.user.id);
      if (branch.kodeCabang) {
        query = query.eq('kode_cabang', branch.kodeCabang);
      } else if (branch.namaCabang) {
        query = query.eq('nama_cabang', branch.namaCabang);
      } else {
        return NextResponse.json({ data: [] });
      }
    }

    if (search) {
      const escaped = search.replace(/[%_,]/g, '');
      if (escaped) {
        query = query.or(
          `nik.ilike.%${escaped}%,nama_anggota.ilike.%${escaped}%,nomor_scan_iuran.ilike.%${escaped}%,nama_cabang.ilike.%${escaped}%`,
        );
      }
    }

    const { data, error } = await query;
    if (error) {
      console.error('Error fetching ketersediaan_iuran:', error);
      return NextResponse.json(
        { error: 'Gagal memuat data ketersediaan iuran' },
        { status: 500 },
      );
    }

    return NextResponse.json({ data: data || [] });
  } catch (error) {
    console.error('Error in GET /api/ketersediaan-iuran:', error);
    return NextResponse.json(
      { error: 'Terjadi kesalahan pada server' },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const guard = await guardPermissions(
    [PERMISSIONS.MANAGE_KEANGGOTAAN],
    'Anda tidak memiliki akses untuk menambahkan data Ketersediaan Iuran',
  );
  if (guard.error) return guard.error;

  if (!supabaseAdmin) {
    return NextResponse.json(
      { error: 'Supabase admin client tidak dikonfigurasi' },
      { status: 503 },
    );
  }

  try {
    const body = await request.json().catch(() => null);
    const anggotaId = typeof body?.anggota_id === 'string' ? body.anggota_id.trim() : '';
    const nomorScanIuran =
      typeof body?.nomor_scan_iuran === 'string' ? body.nomor_scan_iuran.trim() : '';
    const fileScanIuran =
      typeof body?.file_scan_iuran === 'string' ? body.file_scan_iuran.trim() : '';
    const catatan = typeof body?.catatan === 'string' ? body.catatan.trim() || null : null;

    if (!anggotaId) {
      return NextResponse.json(
        { error: 'Anggota (NIK) wajib dipilih.' },
        { status: 400 },
      );
    }
    if (!nomorScanIuran) {
      return NextResponse.json(
        { error: 'Nomor scan iuran wajib diisi.' },
        { status: 400 },
      );
    }
    if (!fileScanIuran) {
      return NextResponse.json(
        { error: 'File hasil scan iuran wajib diunggah.' },
        { status: 400 },
      );
    }

    const { data: anggota, error: anggotaError } = await supabaseAdmin
      .from('anggota')
      .select('id, nik, nama_anggota, kode_cabang, nama_cabang')
      .eq('id', anggotaId)
      .is('deleted_at', null)
      .maybeSingle();

    if (anggotaError || !anggota) {
      return NextResponse.json(
        { error: 'Data anggota tidak ditemukan.' },
        { status: 404 },
      );
    }

    const scopeCheck = await assertAnggotaCabangScope(guard.user, anggota);
    if (!scopeCheck.allowed) return scopeCheck.error;

    const { data: inserted, error: insertError } = await supabaseAdmin
      .from('ketersediaan_iuran')
      .insert({
        anggota_id: anggota.id,
        nik: anggota.nik,
        nama_anggota: anggota.nama_anggota,
        kode_cabang: anggota.kode_cabang ?? null,
        nama_cabang: anggota.nama_cabang ?? null,
        nomor_scan_iuran: nomorScanIuran,
        file_scan_iuran: fileScanIuran,
        catatan,
        created_by: guard.user.id,
        created_by_name: guard.user.name || guard.user.email || null,
      })
      .select('*')
      .single();

    if (insertError) {
      console.error('Error inserting ketersediaan_iuran:', insertError);
      return NextResponse.json(
        { error: 'Gagal menyimpan data ketersediaan iuran.' },
        { status: 500 },
      );
    }

    // Sinkronkan flag form_kesediaan_iuran pada data anggota (best-effort).
    await supabaseAdmin
      .from('anggota')
      .update({
        form_kesediaan_iuran: true,
        updated_at: new Date().toISOString(),
      })
      .eq('id', anggota.id);

    void writeAudit({
      module: 'keanggotaan',
      tableName: 'ketersediaan_iuran',
      entityId: inserted.id,
      action: 'CREATE',
      actorUserId: guard.user.id,
      actorName: guard.user.name ?? guard.user.email ?? null,
      actorRoleSlug: guard.user.role?.slug ?? null,
      newValues: {
        anggota_id: anggota.id,
        nik: anggota.nik,
        nomor_scan_iuran: nomorScanIuran,
        file_scan_iuran: fileScanIuran,
      },
      reason: 'Input dokumen ketersediaan iuran anggota',
      source: 'api',
    });

    return NextResponse.json({ data: inserted }, { status: 201 });
  } catch (error) {
    console.error('Error in POST /api/ketersediaan-iuran:', error);
    return NextResponse.json(
      { error: 'Terjadi kesalahan pada server.' },
      { status: 500 },
    );
  }
}
