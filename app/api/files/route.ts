/**
 * S4 (Fase 1) — Endpoint penyajian dokumen via Signed URL.
 * GET /api/files?path=<folder/file.ext>&bucket=<anggota|dana-kematian>
 *
 * Keamanan berlapis:
 *   1. Session NextAuth (wajib — dokumen tidak pernah public).
 *   2. Permission per bucket:
 *      - dana-kematian → kapabilitas Dakem (manage_pc / verify_pp / access).
 *      - anggota → permission Keanggotaan (view/manage/access).
 *   3. Redirect 302 ke signed URL berumur 300 detik (bucket private = S5).
 */
import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-storage';
import { getCurrentUser } from '@/lib/rbac-server';
import { hasAnyPermission, PERMISSIONS } from '@/lib/rbac';

const ALLOWED_BUCKETS = new Set(['anggota', 'dana-kematian']);

/** Validasi path ketat — mencegah path traversal. */
function isValidStoragePath(path: string): boolean {
  if (!path || path.length > 512) return false;
  return /^[a-z0-9-]+\/[A-Za-z0-9._-]+$/.test(path);
}

export async function GET(request: NextRequest) {
  try {
    // 1) Session wajib.
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Silakan login terlebih dahulu' }, { status: 401 });
    }

    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Supabase admin client tidak dikonfigurasi' }, { status: 503 });
    }

    // 2) Validasi parameter.
    const { searchParams } = new URL(request.url);
    const path = searchParams.get('path') || '';
    const bucket = searchParams.get('bucket') || '';

    if (!path || !bucket) {
      return NextResponse.json({ error: 'Parameter path dan bucket wajib diisi' }, { status: 400 });
    }
    if (!ALLOWED_BUCKETS.has(bucket)) {
      return NextResponse.json({ error: 'Bucket tidak dikenal' }, { status: 400 });
    }
    if (!isValidStoragePath(path)) {
      return NextResponse.json({ error: 'Path dokumen tidak valid' }, { status: 400 });
    }

    // 3) Permission gate per bucket.
    if (bucket === 'dana-kematian') {
      const canDakem = hasAnyPermission(user, [
        PERMISSIONS.ACCESS_DANA_KEMATIAN,
        PERMISSIONS.MANAGE_DANA_KEMATIAN,
        PERMISSIONS.DAKEM_MANAGE_PC,
        PERMISSIONS.DAKEM_VERIFY_PP,
      ]);
      if (!canDakem) {
        return NextResponse.json(
          { error: 'Anda tidak memiliki akses ke dokumen Dana Kematian' },
          { status: 403 },
        );
      }
    } else {
      const canKeanggotaan = hasAnyPermission(user, [
        PERMISSIONS.VIEW_KEANGGOTAAN,
        PERMISSIONS.MANAGE_KEANGGOTAAN,
        PERMISSIONS.ACCESS_KEANGGOTAAN,
      ]);
      if (!canKeanggotaan) {
        return NextResponse.json(
          { error: 'Anda tidak memiliki akses ke dokumen anggota' },
          { status: 403 },
        );
      }
    }

    // 4) Signed URL (300 detik — cukup untuk preview/download, terlalu
    //    singkat untuk dibagikan ke pihak luar).
    const { data, error } = await supabaseAdmin.storage
      .from(bucket)
      .createSignedUrl(path, 300);

    if (error || !data?.signedUrl) {
      return NextResponse.json(
        { error: 'Dokumen tidak ditemukan atau tidak dapat diakses' },
        { status: 404 },
      );
    }

    // 5) 302 redirect — frontend dapat memakai URL endpoint ini langsung
    //    sebagai href/src (signed URL tidak tertanam permanen di markup).
    return NextResponse.redirect(data.signedUrl, 302);
  } catch (error) {
    console.error('Error in GET /api/files:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan pada server' }, { status: 500 });
  }
}
