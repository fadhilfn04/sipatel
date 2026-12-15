import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { getClientIP } from '@/lib/api';
import { guardPermissions } from '@/lib/api-guard';
import { isUnique } from '@/lib/db';
import { prisma } from '@/lib/prisma';
import { PERMISSIONS } from '@/lib/rbac';
import { systemLog } from '@/services/system-log';
import {
  PermissionSchema,
  PermissionSchemaType,
} from '@/app/(protected)/user-management/permissions/forms/permission-schema';

// GET: Fetch a specific permission by ID
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const guard = await guardPermissions(
      [PERMISSIONS.MANAGE_PERMISSIONS],
      'Anda tidak memiliki akses untuk melihat detail hak akses',
    );
    if (guard.error) return guard.error;

    const { id } = await params;

    const permission = await prisma.userPermission.findUnique({
      where: { id },
    });

    if (!permission) {
      return NextResponse.json(
        { message: 'Record not found. Someone might have deleted it already.' },
        { status: 404 },
      );
    }

    return NextResponse.json(permission);
  } catch {
    return NextResponse.json(
      { message: 'Oops! Something went wrong. Please try again in a moment.' },
      { status: 500 },
    );
  }
}

// PUT: Edit a specific permission by ID
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const guard = await guardPermissions(
      [PERMISSIONS.MANAGE_PERMISSIONS],
      'Anda tidak memiliki akses untuk mengubah hak akses',
    );
    if (guard.error) return guard.error;

    const actor = guard.user;

    const { id } = await params;
    const clientIp = getClientIP(request);

    // Ensure the ID is provided
    if (!id) {
      return NextResponse.json({ error: 'Invalid input.' }, { status: 400 });
    }

    // Check if record exists
    const existingPermission = await prisma.userPermission.findUnique({
      where: { id },
    });
    if (!existingPermission) {
      return NextResponse.json(
        { message: 'Record not found. Someone might have deleted it already.' },
        { status: 404 },
      );
    }

    const body = await request.json();
    const parsedData = PermissionSchema.safeParse(body);
    if (!parsedData.success) {
      return NextResponse.json({ error: 'Invalid input.' }, { status: 400 });
    }

    const { name, description }: PermissionSchemaType = parsedData.data;

    // Check uniqueness for name only (slug is not updatable)
    const isUniquePermission = await isUnique(
      'userPermission',
      { name },
      { id },
    );
    if (!isUniquePermission) {
      return NextResponse.json(
        { message: 'Name and slug must be unique.' },
        { status: 400 },
      );
    }

    // Update the permission (excluding slug)
    const updatedPermission = await prisma.userPermission.update({
      where: { id },
      data: { name, description },
    });

    // Log the event
    await systemLog({
      event: 'update',
      userId: actor.id,
      entityId: id,
      entityType: 'user.permission',
      description: 'User permission updated.',
      ipAddress: clientIp,
      oldValues: {
        slug: existingPermission.slug,
        name: existingPermission.name,
        description: existingPermission.description,
      },
      newValues: {
        name: updatedPermission.name,
        description: updatedPermission.description,
      },
    });

    return NextResponse.json(updatedPermission);
  } catch {
    return NextResponse.json(
      { message: 'Oops! Something went wrong. Please try again in a moment.' },
      { status: 500 },
    );
  }
}

// DELETE: Remove a specific permission by ID
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const guard = await guardPermissions(
      [PERMISSIONS.MANAGE_PERMISSIONS],
      'Anda tidak memiliki akses untuk menghapus hak akses',
    );
    if (guard.error) return guard.error;

    const actor = guard.user;

    const { id } = await params;
    const clientIp = getClientIP(request);

    if (!id) {
      return NextResponse.json(
        { message: 'Invalid input. Please check your data and try again.' },
        { status: 400 },
      );
    }

    // Check if the permission exists
    const existingPermission = await prisma.userPermission.findUnique({
      where: { id },
    });
    if (!existingPermission) {
      return NextResponse.json(
        { message: 'Requested data tidak ditemukan.' },
        { status: 404 },
      );
    }

    // Perform deletion in a transaction to ensure atomicity
    await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // Delete linked role permissions
      await tx.userRolePermission.deleteMany({
        where: { permissionId: id },
      });

      // Delete the permission itself
      await tx.userPermission.delete({
        where: { id },
      });

      // Log the event
      await systemLog(
        {
          event: 'delete',
          userId: actor.id,
          entityId: id,
          entityType: 'user.permission',
          description: 'User permission deleted.',
          ipAddress: clientIp,
          oldValues: {
            slug: existingPermission.slug,
            name: existingPermission.name,
            description: existingPermission.description,
          },
        },
        tx,
      );
    });

    return NextResponse.json({ message: 'Permission deleted successfully.' });
  } catch {
    return NextResponse.json(
      { message: 'Oops! Something went wrong. Please try again in a moment.' },
      { status: 500 },
    );
  }
}
