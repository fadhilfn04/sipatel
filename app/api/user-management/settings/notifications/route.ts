import { NextRequest, NextResponse } from 'next/server';
import { getClientIP } from '@/lib/api';
import { guardPermissions } from '@/lib/api-guard';
import { prisma } from '@/lib/prisma';
import { PERMISSIONS } from '@/lib/rbac';
import { systemLog } from '@/services/system-log';
import { NotificationSettingsSchema } from '@/app/(protected)/user-management/settings/forms/notification-settings-schema';

export async function POST(request: NextRequest) {
  try {
    const guard = await guardPermissions(
      [PERMISSIONS.MANAGE_SYSTEM],
      'Anda tidak memiliki akses untuk mengubah pengaturan notifikasi',
    );
    if (guard.error) return guard.error;

    const actor = guard.user;

    const clientIp = getClientIP(request);
    const settings = await prisma.systemSetting.findFirst();
    if (!settings) {
      return NextResponse.json(
        { message: 'Settings tidak ditemukan.' },
        { status: 404 },
      );
    }

    // Parse the request body
    const body = await request.json();
    const parsedData = NotificationSettingsSchema.safeParse(body);
    if (!parsedData.success) {
      return NextResponse.json(
        { message: 'Invalid input. Please check your data and try again.' },
        { status: 400 }, // Bad Request
      );
    }

    // Update the settings in the database
    const updatedSettings = await prisma.systemSetting.update({
      where: { id: settings.id }, // Adjust based on your logic to fetch the correct setting
      data: parsedData.data,
    });

    // Log the event
    await systemLog({
      event: 'update',
      userId: actor.id,
      entityId: actor.id,
      entityType: 'system.settings',
      description: 'System notifications updated.',
      ipAddress: clientIp,
    });

    // Return success response
    return NextResponse.json(
      {
        message: 'Notification settings berhasil diperbarui',
        data: updatedSettings,
      },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      {
        message: 'An error occurred while updating the notification settings.',
      },
      { status: 500 },
    );
  }
}
