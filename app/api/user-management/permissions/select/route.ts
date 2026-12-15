import { NextResponse } from 'next/server';
import { guardPermissions } from '@/lib/api-guard';
import { prisma } from '@/lib/prisma';
import { PERMISSIONS } from '@/lib/rbac';

export async function GET() {
  try {
    const guard = await guardPermissions(
      [PERMISSIONS.MANAGE_PERMISSIONS, PERMISSIONS.MANAGE_ROLES],
      'Anda tidak memiliki akses untuk melihat daftar hak akses',
    );
    if (guard.error) return guard.error;

    const permissions = await prisma.userPermission.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
      },
      orderBy: {
        name: 'asc',
      },
    });

    return NextResponse.json(permissions);
  } catch {
    return NextResponse.json(
      { message: 'Oops! Something went wrong. Please try again in a moment.' },
      { status: 500 },
    );
  }
}
