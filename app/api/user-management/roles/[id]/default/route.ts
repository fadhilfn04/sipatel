import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { getClientIP } from '@/lib/api';
import { guardPermissions } from '@/lib/api-guard';
import { prisma } from '@/lib/prisma';
import { PERMISSIONS } from '@/lib/rbac';
import { validateDefaultRoleChange } from '@/lib/server/user-management-guard';
import { systemLog } from '@/services/system-log';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const guard = await guardPermissions(
      [PERMISSIONS.MANAGE_ROLES],
      'Anda tidak memiliki akses untuk mengubah role default',
    );
    if (guard.error) return guard.error;

    const actor = guard.user;

    const clientIp = getClientIP(request);
    const { id } = await params;

    // Validate the input
    if (!id) {
      return NextResponse.json(
        { message: 'Role ID is required.' },
        { status: 400 },
      );
    }

    // Check if the role exists
    const role = await prisma.userRole.findUnique({
      where: { id },
    });

    if (!role) {
      return NextResponse.json(
        { message: `Role with ID ${id} not found.` },
        { status: 404 },
      );
    }

    const defaultCheck = validateDefaultRoleChange({
      targetRoleSlug: role.slug,
    });
    if (!defaultCheck.allowed) {
      return NextResponse.json(
        { error: defaultCheck.message, message: defaultCheck.message },
        { status: defaultCheck.status ?? 403 },
      );
    }

    // Reset all other roles to isDefault = false and set the specified role to isDefault = true in a transaction
    await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // Set all roles' isDefault to false
      await tx.userRole.updateMany({
        where: { isDefault: true },
        data: { isDefault: false },
      });

      // Set the specified role to isDefault = true
      await tx.userRole.update({
        where: { id },
        data: { isDefault: true },
      });

      // Log the event
      await systemLog(
        {
          event: 'update',
          userId: actor.id,
          entityId: id,
          entityType: 'user.role',
          description: 'User role set default.',
          ipAddress: clientIp,
          oldValues: { roleId: id, isDefault: role.isDefault },
          newValues: { roleId: id, isDefault: true },
        },
        tx,
      );
    });

    return NextResponse.json({
      message: `Role successfully set as the default.`,
    });
  } catch {
    return NextResponse.json(
      { message: 'Oops! Something went wrong. Please try again in a moment.' },
      { status: 500 },
    );
  }
}
