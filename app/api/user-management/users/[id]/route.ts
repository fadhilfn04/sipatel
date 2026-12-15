import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { getClientIP } from '@/lib/api';
import { guardPermissions } from '@/lib/api-guard';
import { prisma } from '@/lib/prisma';
import { PERMISSIONS, ROLES } from '@/lib/rbac';
import {
  SAFE_USER_WITH_ROLE_SELECT,
  validateUserDeletion,
  validateUserRoleUpdate,
} from '@/lib/server/user-management-guard';
import { systemLog } from '@/services/system-log';
import {
  UserProfileSchema,
  UserProfileSchemaType,
} from '@/app/(protected)/user-management/users/[id]/forms/user-profile-schema';
import { UserStatus } from '@/app/models/user';

// GET: Fetch a specific user by ID, including role (never exposes password hash)
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const guard = await guardPermissions(
      [PERMISSIONS.MANAGE_USERS],
      'Anda tidak memiliki akses untuk melihat detail pengguna',
    );
    if (guard.error) return guard.error;

    const { id } = await params;

    // Fetch the user and their associated role without exposing `password`
    const user = await prisma.user.findUnique({
      where: { id },
      select: SAFE_USER_WITH_ROLE_SELECT,
    });

    if (!user) {
      return NextResponse.json(
        { message: 'Record not found. Someone might have deleted it already.' },
        { status: 404 },
      );
    }

    return NextResponse.json(user);
  } catch {
    return NextResponse.json(
      { message: 'Oops! Something went wrong. Please try again in a moment.' },
      { status: 500 },
    );
  }
}

// PUT: Edit a specific user by ID
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const guard = await guardPermissions(
      [PERMISSIONS.MANAGE_USERS],
      'Anda tidak memiliki akses untuk mengubah data pengguna',
    );
    if (guard.error) return guard.error;

    const actor = guard.user;

    const { id } = await params;

    // Ensure the user ID is provided
    if (!id) {
      return NextResponse.json(
        { message: 'Invalid input.' },
        { status: 400 }, // Bad request
      );
    }

    const clientIp = getClientIP(request);
    const body = await request.json();

    const parsedData = UserProfileSchema.safeParse(body);
    if (!parsedData.success) {
      return NextResponse.json(
        { message: 'Invalid input.' },
        { status: 400 }, // Bad Request
      );
    }

    const { name, status, roleId }: UserProfileSchemaType = parsedData.data;

    // Check if the role exists
    const roleExists = await prisma.userRole.findUnique({
      where: { id: roleId },
    });
    if (!roleExists) {
      return NextResponse.json(
        { message: 'Role does not exist' },
        { status: 400 },
      );
    }

    // Snapshot user lama untuk audit old/new + guard self/last-admin.
    const existingUser = await prisma.user.findUnique({
      where: { id },
      include: { role: true },
    });
    if (!existingUser) {
      return NextResponse.json(
        { message: 'Record not found. Someone might have deleted it already.' },
        { status: 404 },
      );
    }

    const otherActiveAdminCount =
      existingUser.role?.slug === ROLES.ADMINISTRATOR
        ? await prisma.user.count({
            where: {
              id: { not: id },
              isTrashed: false,
              status: UserStatus.ACTIVE,
              role: { slug: ROLES.ADMINISTRATOR },
            },
          })
        : 1;

    const updateGuard = validateUserRoleUpdate({
      actorId: actor.id,
      actorRoleSlug: actor.role?.slug,
      targetUserId: id,
      currentRoleId: existingUser.roleId,
      currentRoleSlug: existingUser.role?.slug,
      nextRoleId: roleId,
      nextRoleSlug: roleExists.slug,
      nextStatus: status,
      otherActiveAdminCount,
    });
    if (!updateGuard.allowed) {
      return NextResponse.json(
        { error: updateGuard.message, message: updateGuard.message },
        { status: updateGuard.status ?? 403 },
      );
    }

    // Use a transaction to insert multiple records atomically
    await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const user = await tx.user.update({
        where: { id },
        data: { name, status: status as UserStatus, roleId },
      });

      // Log the event
      await systemLog(
        {
          event: 'update',
          userId: actor.id,
          entityId: user.id,
          entityType: 'user.profile',
          description: 'User profile updated.',
          ipAddress: clientIp,
          oldValues: existingUser
            ? {
                name: existingUser.name,
                status: existingUser.status,
                roleId: existingUser.roleId,
              }
            : null,
          newValues: { name, status, roleId },
        },
        tx,
      );

      return user;
    });

    return NextResponse.json(
      { message: 'User profile successfully updated.' },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { message: 'Oops! Something went wrong. Please try again in a moment.' },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const guard = await guardPermissions(
      [PERMISSIONS.MANAGE_USERS],
      'Anda tidak memiliki akses untuk menghapus pengguna',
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

    // Check if the user exists & enforce protected / self / last-admin guards
    const userToDelete = await prisma.user.findUnique({
      where: { id },
      include: { role: true },
    });
    if (!userToDelete) {
      return NextResponse.json(
        { message: 'Record not found. Someone might have deleted it already.' },
        { status: 404 },
      );
    }

    const otherActiveAdminCount =
      userToDelete.role?.slug === ROLES.ADMINISTRATOR
        ? await prisma.user.count({
            where: {
              id: { not: id },
              isTrashed: false,
              status: UserStatus.ACTIVE,
              role: { slug: ROLES.ADMINISTRATOR },
            },
          })
        : 1;

    const deleteGuard = validateUserDeletion({
      actorId: actor.id,
      actorRoleSlug: actor.role?.slug,
      targetUserId: id,
      targetIsProtected: userToDelete.isProtected,
      targetRoleSlug: userToDelete.role?.slug,
      otherActiveAdminCount,
    });
    if (!deleteGuard.allowed) {
      return NextResponse.json(
        { error: deleteGuard.message, message: deleteGuard.message },
        { status: deleteGuard.status ?? 403 },
      );
    }

    // Use a transaction to insert multiple records atomically
    await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const user = await tx.user.update({
        where: { id, isProtected: false },
        data: { isTrashed: true, status: UserStatus.INACTIVE },
      });

      // Log the event
      await systemLog(
        {
          event: 'trash',
          userId: actor.id,
          entityId: user.id,
          entityType: 'user',
          description: 'User trashed.',
          ipAddress: clientIp,
          oldValues: userToDelete
            ? { email: userToDelete.email, name: userToDelete.name, status: userToDelete.status }
            : null,
          newValues: { isTrashed: true, status: 'INACTIVE' },
        },
        tx,
      );

      return user;
    });

    return NextResponse.json(
      { message: 'User successfully deleted.' },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { message: 'Oops! Something went wrong. Please try again in a moment.' },
      { status: 500 },
    );
  }
}
