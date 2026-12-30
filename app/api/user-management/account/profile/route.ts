import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { getClientIP } from '@/lib/api';
import { prisma } from '@/lib/prisma';
import {
  deleteAvatarFromSupabaseStorage,
  uploadAvatarToSupabaseStorage,
} from '@/lib/supabase-storage';
import { SAFE_USER_SELECT } from '@/lib/server/user-management-guard';
import { systemLog } from '@/services/system-log';
import { AccountProfileSchema } from '@/app/(protected)/user-management/account/forms/account-profile-schema';
import authOptions from '@/app/api/auth/[...nextauth]/auth-options';

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session) {
      return NextResponse.json(
        { message: 'Permintaan tidak sah' },
        { status: 401 }, // Unauthorized
      );
    }

    const clientIp = getClientIP(request);

    // Parse the form data
    const formData = await request.formData();

    const rawAvatarFile = formData.get('avatarFile');
    const rawAvatarAction = formData.get('avatarAction');

    // Extract form data
    const parsedData = {
      name: formData.get('name'),
      avatarFile: rawAvatarFile instanceof File && rawAvatarFile.size > 0 ? rawAvatarFile : null,
      avatarAction: typeof rawAvatarAction === 'string' ? rawAvatarAction : '',
    };

    // Validate the input using Zod schema
    const validationResult = AccountProfileSchema.safeParse(parsedData);
    if (!validationResult.success) {
      const firstError = validationResult.error.issues[0]?.message || 'Input tidak valid.';
      return NextResponse.json(
        { message: firstError, error: firstError },
        { status: 400 },
      );
    }

    const { name, avatarFile, avatarAction } = validationResult.data;

    // Fetch current avatar from DB so we delete the actual latest file
    const currentUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { avatar: true },
    });
    const previousAvatar = currentUser?.avatar ?? session.user?.avatar ?? null;

    // Handle avatar removal
    if (avatarAction === 'remove' && previousAvatar) {
      try {
        await deleteAvatarFromSupabaseStorage(previousAvatar);
      } catch (error) {
        console.error('Failed to remove previous avatar from Supabase Storage:', error);
      }
    }

    // Handle new avatar upload
    let avatarUrl = previousAvatar;
    if (
      avatarAction === 'save' &&
      avatarFile instanceof File &&
      avatarFile.size > 0
    ) {
      try {
        avatarUrl = await uploadAvatarToSupabaseStorage(avatarFile);
        if (previousAvatar && previousAvatar !== avatarUrl) {
          deleteAvatarFromSupabaseStorage(previousAvatar).catch((err) => {
            console.error('Failed to cleanup old avatar:', err);
          });
        }
      } catch (error) {
        console.error('Failed to upload avatar to Supabase Storage:', error);
        return NextResponse.json(
          {
            message:
              error instanceof Error
                ? `Gagal mengunggah avatar: ${error.message}`
                : 'Gagal mengunggah avatar.',
          },
          { status: 500 },
        );
      }
    }

    // Save or update the user in the database (never exposes password hash)
    const updatedUser = await prisma.user.update({
      where: { id: session.user.id },
      data: {
        name,
        avatar:
          avatarAction === 'remove'
            ? null
            : avatarAction === 'save'
              ? avatarUrl
              : undefined,
      },
      select: SAFE_USER_SELECT,
    });

    // Log the event
    await systemLog({
      event: 'update',
      userId: session.user.id,
      entityId: session.user.id,
      entityType: 'user.account',
      description: 'User account updated.',
      ipAddress: clientIp,
    });

    return NextResponse.json(updatedUser);
  } catch (error) {
    console.error('Error in POST /api/user-management/account/profile:', error);
    return NextResponse.json(
      { message: 'Terjadi kesalahan saat menyimpan profil. Silakan coba lagi.' },
      { status: 500 },
    );
  }
}
