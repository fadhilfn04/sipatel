import { NextRequest, NextResponse } from 'next/server';
import { getClientIP } from '@/lib/api';
import { guardPermissions } from '@/lib/api-guard';
import { prisma } from '@/lib/prisma';
import { PERMISSIONS } from '@/lib/rbac';
import { systemLog } from '@/services/system-log';
import { SocialSettingsSchema } from '@/app/(protected)/user-management/settings/forms/social-settings-schema';

export async function POST(request: NextRequest) {
  try {
    const guard = await guardPermissions(
      [PERMISSIONS.MANAGE_SYSTEM],
      'Anda tidak memiliki akses untuk mengubah pengaturan sosial',
    );
    if (guard.error) return guard.error;

    const actor = guard.user;

    const clientIp = getClientIP(request);

    // Parse the request body as JSON
    const body = await request.json();

    const settings = await prisma.systemSetting.findFirst();
    if (!settings) {
      return NextResponse.json(
        { message: 'Settings tidak ditemukan.' },
        { status: 404 },
      );
    }

    // Validate the input using the Zod schema
    const validationResult = SocialSettingsSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { message: 'Invalid input. Please check your data and try again.' },
        { status: 400 },
      );
    }

    // Update only the social settings fields
    await prisma.systemSetting.update({
      where: { id: settings.id },
      data: validationResult.data,
    });

    // Log the event
    await systemLog({
      event: 'update',
      userId: actor.id,
      entityId: actor.id,
      entityType: 'system.settings',
      description: 'System settings updated.',
      ipAddress: clientIp,
    });

    // Return success response
    return NextResponse.json(
      { message: 'Social settings berhasil diperbarui' },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { message: 'Oops! Something went wrong. Please try again in a moment.' },
      { status: 500 },
    );
  }
}
