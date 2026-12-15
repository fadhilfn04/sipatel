import { NextResponse } from 'next/server';
import { guardPermissions } from '@/lib/api-guard';
import { prisma } from '@/lib/prisma';
import { PERMISSIONS } from '@/lib/rbac';

export async function GET() {
  try {
    const guard = await guardPermissions(
      [
        PERMISSIONS.MANAGE_ROLES,
        PERMISSIONS.MANAGE_USERS,
        PERMISSIONS.ACCESS_USER_MANAGEMENT,
      ],
      'Anda tidak memiliki akses untuk melihat daftar role',
    );
    if (guard.error) return guard.error;

    const roles = await prisma.userRole.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
      },
      orderBy: {
        name: 'asc',
      },
    });

    return NextResponse.json(roles);
  } catch {
    return NextResponse.json(
      { message: 'Oops! Something went wrong. Please try again in a moment.' },
      { status: 500 },
    );
  }
}
