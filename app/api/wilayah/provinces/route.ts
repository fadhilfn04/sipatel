import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import fallbackProvinces from '@/lib/data/provinces.json';

const CACHE_HEADER = 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400';

export async function GET() {
  try {
    const rows = await prisma.$queryRaw<Array<{ id: string; name: string }>>`
      SELECT id, name
      FROM public.provinces
      ORDER BY name ASC
    `;

    if (rows.length > 0) {
      return NextResponse.json(rows, {
        headers: { 'Cache-Control': CACHE_HEADER },
      });
    }
  } catch (error) {
    console.error('Error fetching provinces from DB:', error);
  }

  return NextResponse.json(fallbackProvinces, {
    headers: { 'Cache-Control': CACHE_HEADER },
  });
}
