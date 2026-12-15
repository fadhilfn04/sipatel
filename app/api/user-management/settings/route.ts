import { NextResponse } from 'next/server';
import { guardPermissions } from '@/lib/api-guard';
import { prisma } from '@/lib/prisma';
import { PERMISSIONS } from '@/lib/rbac';

export async function GET() {
  try {
    const guard = await guardPermissions(
      [PERMISSIONS.ACCESS_SETTINGS, PERMISSIONS.MANAGE_SYSTEM],
      'Anda tidak memiliki akses untuk melihat pengaturan sistem',
    );
    if (guard.error) return guard.error;

    // Get settings
    const settings = await prisma.systemSetting.findFirst();

    // Fetch all roles from the UserRole table and sort by name
    const roles = await prisma.userRole.findMany({
      select: { id: true, name: true }, // Adjust selection based on your schema
      orderBy: { name: 'asc' }, // Sort by name in ascending order
    });

    // Return the setting and sorted role list data
    return NextResponse.json({ settings, roles });
  } catch {
    return NextResponse.json(
      { message: 'Oops! Something went wrong. Please try again in a moment.' },
      { status: 500 },
    );
  }
}
