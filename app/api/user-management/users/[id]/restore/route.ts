import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { getClientIP } from '@/lib/api';
import { guardPermissions } from '@/lib/api-guard';
import { prisma } from '@/lib/prisma';
import { PERMISSIONS } from '@/lib/rbac';
import { SAFE_USER_SELECT } from '@/lib/server/user-management-guard';
import { systemLog } from '@/services/system-log';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const guard = await guardPermissions(
      [PERMISSIONS.MANAGE_USERS],
      'Anda tidak memiliki akses untuk memulihkan pengguna',
    );
    if (guard.error) return guard.error;

    const actor = guard.user;
    const clientIp = getClientIP(request);
    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { error: 'Invalid input.' },
        { status: 400 }, // Bad request
      );
    }

    // Use a transaction to insert multiple records atomically
    const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const user = await tx.user.update({
        where: { id, isProtected: false },
        data: { isTrashed: false },
        select: SAFE_USER_SELECT,
      });

      // Log the event
      await systemLog(
        {
          event: 'restore',
          userId: actor.id,
          entityId: user.id,
          entityType: 'user',
          description: 'User restored.',
          ipAddress: clientIp,
        },
        tx,
      );

      return user;
    });

    return NextResponse.json(
      {
        message: 'User successfully restored.',
        user: result,
      },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { message: 'Oops! Something went wrong. Please try again in a moment.' },
      { status: 500 },
    );
  }
}
