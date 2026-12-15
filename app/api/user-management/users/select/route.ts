import { NextRequest, NextResponse } from 'next/server';
import { guardPermissions } from '@/lib/api-guard';
import { prisma } from '@/lib/prisma';
import { PERMISSIONS } from '@/lib/rbac';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get('query') || ''; // Extract search query

  try {
    const guard = await guardPermissions(
      [
        PERMISSIONS.MANAGE_USERS,
        PERMISSIONS.ACCESS_USER_MANAGEMENT,
        PERMISSIONS.AUDIT_TRAIL_VIEW,
      ],
      'Anda tidak memiliki akses untuk melihat daftar pengguna',
    );
    if (guard.error) return guard.error;

    // Fetch users
    const users = await prisma.user.findMany({
      where: {
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { email: { contains: query, mode: 'insensitive' } },
        ],
      },
      select: {
        id: true,
        name: true,
        email: true,
        avatar: true,
        status: true,
        createdAt: true,
      },
      orderBy: {
        name: 'asc',
      },
    });

    return NextResponse.json(users);
  } catch {
    return NextResponse.json(
      { message: 'Oops! Something went wrong. Please try again in a moment.' },
      { status: 500 },
    );
  }
}
