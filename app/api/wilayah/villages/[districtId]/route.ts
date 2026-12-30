import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const CACHE_HEADER = 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ districtId: string }> }
) {
  try {
    const { districtId } = await params;
    const rows = await prisma.$queryRaw<
      Array<{ id: string; district_id: string; name: string }>
    >`
      SELECT id, district_id, name
      FROM public.villages
      WHERE district_id = ${districtId}
      ORDER BY name ASC
    `;

    return NextResponse.json(rows, {
      headers: { 'Cache-Control': CACHE_HEADER },
    });
  } catch (error) {
    console.error('Error fetching villages from DB:', error);
    return NextResponse.json(
      { error: 'Failed to fetch villages' },
      { status: 500 }
    );
  }
}
