import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const CACHE_HEADER = 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ provinceId: string }> }
) {
  try {
    const { provinceId } = await params;
    const rows = await prisma.$queryRaw<
      Array<{ id: string; province_id: string; name: string }>
    >`
      SELECT id, province_id, name
      FROM public.regencies
      WHERE province_id = ${provinceId}
      ORDER BY name ASC
    `;

    return NextResponse.json(rows, {
      headers: { 'Cache-Control': CACHE_HEADER },
    });
  } catch (error) {
    console.error('Error fetching regencies from DB:', error);
    return NextResponse.json(
      { error: 'Failed to fetch regencies' },
      { status: 500 }
    );
  }
}
