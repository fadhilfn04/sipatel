import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import bcrypt from 'bcrypt';
import { getClientIP } from '@/lib/api';
import { guardPermissions } from '@/lib/api-guard';
import { prisma } from '@/lib/prisma';
import { PERMISSIONS } from '@/lib/rbac';
import {
  SAFE_USER_SELECT,
  validateUserRoleOnCreate,
} from '@/lib/server/user-management-guard';
import { systemLog } from '@/services/system-log';
import {
  UserAddSchema,
  UserAddSchemaType,
} from '@/app/(protected)/user-management/users/forms/user-add-schema';
import { UserStatus } from '@/app/models/user';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const page = parseInt(searchParams.get('page') || '1', 10);
  const limit = parseInt(searchParams.get('limit') || '10', 10);
  const query = searchParams.get('query') || '';
  const sortField = searchParams.get('sort') || 'name';
  const sortDirection = searchParams.get('dir') === 'desc' ? 'desc' : 'asc';
  const status = searchParams.get('status') || null;
  const roleId = searchParams.get('roleId') || null;

  try {
    const guard = await guardPermissions(
      [PERMISSIONS.MANAGE_USERS],
      'Anda tidak memiliki akses untuk melihat daftar pengguna',
    );
    if (guard.error) return guard.error;

    // Map status query to enum type, fallback to null if invalid
    const statusFilter =
      status && status !== 'all' ? (status as UserStatus) : undefined;

    // Count total users with filters
    const totalCount = await prisma.user.count({
      where: {
        AND: [
          ...(statusFilter ? [{ status: statusFilter }] : []), // Add status filter if valid
          ...(roleId && roleId !== 'all' ? [{ roleId }] : []), // Add role filter if valid
          {
            OR: [
              { name: { contains: query, mode: 'insensitive' } },
              { email: { contains: query, mode: 'insensitive' } },
            ],
          },
        ],
      },
    });

    // Set order logic
    const sortMap: Record<string, object> = {
      name: { name: sortDirection as 'asc' | 'desc' },
      role_name: { role: { name: sortDirection as 'asc' | 'desc' } },
      status: { status: sortDirection as 'asc' | 'desc' },
      createdAt: { createdAt: sortDirection as 'asc' | 'desc' },
      lastSignInAt: { lastSignInAt: sortDirection as 'asc' | 'desc' },
    };

    // Default to createdAt sorting if no valid field is found
    const orderBy = sortMap[sortField] ?? {
      createdAt: sortDirection as 'asc' | 'desc',
    };

    // Fetch users with filters
    const users = await prisma.user.findMany({
      where: {
        AND: [
          ...(statusFilter ? [{ status: statusFilter }] : []), // Add status filter if valid
          ...(roleId && roleId !== 'all' ? [{ roleId }] : []), // Add role filter if valid
          {
            OR: [
              { name: { contains: query, mode: 'insensitive' } },
              { email: { contains: query, mode: 'insensitive' } },
            ],
          },
        ],
      },
      skip: (page - 1) * limit,
      take: limit,
      orderBy,
      select: {
        id: true,
        isTrashed: true,
        avatar: true,
        name: true,
        email: true,
        status: true,
        createdAt: true,
        lastSignInAt: true,
        role: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    return NextResponse.json({
      data: users,
      pagination: {
        total: totalCount,
        page,
        limit,
      },
    });
  } catch {
    return NextResponse.json(
      { message: 'Oops! Something went wrong. Please try again in a moment.' },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const guard = await guardPermissions(
      [PERMISSIONS.MANAGE_USERS],
      'Anda tidak memiliki akses untuk menambah pengguna',
    );
    if (guard.error) return guard.error;

    const actor = guard.user;

    const clientIp = getClientIP(request);
    const body = await request.json();
    const parsedData = UserAddSchema.safeParse(body);

    if (!parsedData.success) {
      return NextResponse.json(
        { error: 'Invalid input.' },
        { status: 400 }, // Bad request
      );
    }

    const { name, email, roleId }: UserAddSchemaType = parsedData.data;

    // Check if the email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json(
        { message: 'Email is already registered.' },
        { status: 409 }, // Conflict
      );
    }

    // Check if the role exists
    const existingRole = await prisma.userRole.findUnique({
      where: { id: roleId },
    });

    if (!existingRole) {
      return NextResponse.json(
        {
          message:
            'Selected role does not exist. Someone might have deleted it already.',
        },
        { status: 404 }, // Not found
      );
    }

    const roleCheck = validateUserRoleOnCreate({
      actorRoleSlug: actor.role?.slug,
      targetRoleSlug: existingRole.slug,
    });
    if (!roleCheck.allowed) {
      return NextResponse.json(
        { error: roleCheck.message, message: roleCheck.message },
        { status: roleCheck.status ?? 403 },
      );
    }

    // Hash the email as the default password for the new user
    const hashedPassword = await bcrypt.hash(email, 10);

    // Use a transaction to insert multiple records atomically
    const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // Create a user with default password (email) and auto-verified email
      const user = await tx.user.create({
        data: {
          name,
          email,
          password: hashedPassword,
          status: UserStatus.ACTIVE,
          emailVerifiedAt: new Date(), // Auto-verify email for admin-created users
          roleId,
        },
        select: SAFE_USER_SELECT,
      });

      // Log the event
      await systemLog(
        {
          event: 'create',
          userId: actor.id,
          entityId: user.id,
          entityType: 'user',
          description: 'User added by user.',
          ipAddress: clientIp,
          newValues: { name, email, status: 'ACTIVE', roleId },
        },
        tx,
      );

      return user;
    });

    return NextResponse.json(
      {
        message: 'User successfully added.',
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
