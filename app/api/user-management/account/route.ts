import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { prisma } from '@/lib/prisma';
import { SAFE_USER_WITH_ROLE_SELECT } from '@/lib/server/user-management-guard';
import authOptions from '@/app/api/auth/[...nextauth]/auth-options';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);

    if (!session) {
      return NextResponse.json(
        { message: 'Permintaan tidak sah' },
        { status: 401 }, // Unauthorized
      );
    }

    // Fetch the user based on the email in the session (never exposes password)
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: SAFE_USER_WITH_ROLE_SELECT,
    });

    // Check if record exists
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
