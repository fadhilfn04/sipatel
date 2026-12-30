import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-storage';
import { getDakemActorContext, getActorCabang } from '@/lib/server/dakem-enforcement';
import {
  buildPcClaimVisibilityFilter,
  canActorViewDakemClaim,
  sanitizeDakemClaimForActor,
} from '@/lib/server/dakem-visibility';

function getClient() {
  if (!supabaseAdmin) throw new Error('Supabase admin client not configured. Set SUPABASE_SERVICE_ROLE_KEY.');
  return supabaseAdmin;
}

export async function GET(request: NextRequest) {
  try {
    // Auth: hanya user dengan kapabilitas Dana Kematian (PC/PP/superuser).
    const actor = await getDakemActorContext();
    if (!actor.userId) {
      return NextResponse.json({ error: 'Silakan login terlebih dahulu', code: 'UNAUTHORIZED' }, { status: 401 });
    }
    if (!actor.canManagePC && !actor.canVerifyPP) {
      return NextResponse.json({ error: 'Anda tidak memiliki akses ke modul Dana Kematian', code: 'PERMISSION_DENIED' }, { status: 403 });
    }

    // Get active claims (not selesai, not ditolak)
    let query = getClient()
      .from('dana_kematian')
      .select('*, anggota:anggota_id(nik)')
      .not('status_proses', 'in', '(selesai,ditolak)')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(10);

    let pcActorContext: {
      isPusat: boolean;
      userId: string;
      kodeCabang: string | null;
      namaCabang: string | null;
    } | null = null;

    if (actor.isCabangOnly) {
      const actorCabang = await getActorCabang(actor.userId);
      pcActorContext = {
        isPusat: false,
        userId: actor.userId,
        kodeCabang: actorCabang.kode_cabang || actorCabang.nama_cabang || null,
        namaCabang: actorCabang.nama_cabang || null,
      };
      query = query.or(buildPcClaimVisibilityFilter(actorCabang));
    }

    const { data: claims, error } = await query;

    if (error) throw error;

    if (!claims) {
      return NextResponse.json([]);
    }

    const visibleClaims = pcActorContext
      ? claims
          .filter(row => canActorViewDakemClaim(row, pcActorContext!).allowed)
          .map(row => sanitizeDakemClaimForActor(row, pcActorContext!))
      : claims;

    // Enrich with progress and duration info
    const enrichedClaims = visibleClaims.map(claim => {
      const timelineFields = [
        claim.waktu_0,
        claim.waktu_1,
        claim.waktu_2,
        claim.waktu_3,
        claim.waktu_4,
        claim.waktu_5,
        claim.waktu_6,
        claim.waktu_7,
      ];

      const completedFields = timelineFields.filter(t => t !== null).length;
      const progress = Math.round((completedFields / timelineFields.length) * 100);

      // Calculate duration
      let totalDays = null;
      const firstTimestamp = timelineFields.find(t => t !== null);
      const lastTimestamp = [
        claim.waktu_7,
        claim.waktu_6,
        claim.waktu_5,
        claim.waktu_4,
        claim.waktu_3,
      ].find(t => t !== null);

      if (firstTimestamp && lastTimestamp) {
        const start = new Date(firstTimestamp);
        const end = new Date(lastTimestamp);
        totalDays = Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      }

      return {
        id: claim.id,
        nama_anggota: claim.nama_anggota,
        status_proses: claim.status_proses,
        created_at: claim.created_at,
        progress,
        duration_info: {
          totalDays,
          isOverdue: false,
        },
      };
    });

    return NextResponse.json(enrichedClaims);
  } catch (error) {
    console.error('Error fetching active claims:', error);
    return NextResponse.json(
      { error: 'Failed to fetch active claims' },
      { status: 500 }
    );
  }
}
