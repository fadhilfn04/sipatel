import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import authOptions from '@/app/api/auth/[...nextauth]/auth-options';
import { AccountEmailSchema } from '@/app/(protected)/user-management/account/forms/account-email-schema';
import { getClientIP } from '@/lib/api';
import { prisma } from '@/lib/prisma';
import { writeAudit } from '@/lib/server/audit-service';
import { SAFE_USER_SELECT } from '@/lib/server/user-management-guard';
import { systemLog } from '@/services/system-log';

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json(
        { message: 'Permintaan tidak sah' },
        { status: 401 },
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = AccountEmailSchema.safeParse(body);
    if (!parsed.success) {
      const firstError =
        parsed.error.issues[0]?.message || 'Format email tidak valid.';
      return NextResponse.json(
        { message: firstError, error: firstError },
        { status: 400 },
      );
    }

    const newEmail = parsed.data.email.trim().toLowerCase();

    const currentUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, email: true, name: true, role: { select: { slug: true } } },
    });

    if (!currentUser) {
      return NextResponse.json(
        { message: 'Akun tidak ditemukan.' },
        { status: 404 },
      );
    }

    if (currentUser.email.toLowerCase() === newEmail) {
      return NextResponse.json(
        { message: 'Email baru sama dengan email saat ini.' },
        { status: 400 },
      );
    }

    const existing = await prisma.user.findFirst({
      where: {
        email: { equals: newEmail, mode: 'insensitive' },
        NOT: { id: currentUser.id },
      },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { message: 'Email sudah digunakan oleh akun lain.' },
        { status: 409 },
      );
    }

    const updatedUser = await prisma.user.update({
      where: { id: currentUser.id },
      data: { email: newEmail },
      select: SAFE_USER_SELECT,
    });

    const clientIp = getClientIP(request);

    await systemLog({
      event: 'update',
      userId: currentUser.id,
      entityId: currentUser.id,
      entityType: 'user.account',
      description: `User changed email from ${currentUser.email} to ${newEmail}.`,
      ipAddress: clientIp,
    });

    void writeAudit({
      module: 'user_management',
      tableName: 'User',
      entityId: currentUser.id,
      action: 'UPDATE',
      actorUserId: currentUser.id,
      actorName: currentUser.name ?? currentUser.email,
      actorRoleSlug: currentUser.role?.slug ?? null,
      oldValues: { email: currentUser.email },
      newValues: { email: newEmail },
      reason: 'Perubahan email mandiri melalui halaman Keamanan Akun',
      source: 'api',
    });

    return NextResponse.json(updatedUser);
  } catch (error) {
    console.error('Error in POST /api/user-management/account/change-email:', error);
    return NextResponse.json(
      { message: 'Terjadi kesalahan saat mengubah email. Silakan coba lagi.' },
      { status: 500 },
    );
  }
}
