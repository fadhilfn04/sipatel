import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const CACHE_HEADER = 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ regencyId: string }> }
) {
  try {
    const { regencyId } = await params;
    const rows = await prisma.$queryRaw<
      Array<{ id: string; regency_id: string; name: string }>
    >`
      SELECT id, regency_id, name
      FROM public.districts
      WHERE regency_id = ${regencyId}
      ORDER BY name ASC
    `;

    return NextResponse.json(rows, {
      headers: { 'Cache-Control': CACHE_HEADER },
    });
  } catch (error) {
    console.error('Error fetching districts from DB:', error);
    return NextResponse.json(
      { error: 'Failed to fetch districts' },
      { status: 500 }
    );
  }
}
