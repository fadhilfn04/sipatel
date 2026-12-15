import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { getCurrentUser, unauthorizedResponse } from '@/lib/rbac-server';
import { supabaseAdmin } from '@/lib/supabase-storage';
import authOptions from '@/app/api/auth/[...nextauth]/auth-options';

function getClient() {
  if (!supabaseAdmin) throw new Error('Supabase admin client not configured.');
  return supabaseAdmin;
}

const PENDAFTAR_ROLE_SLUG = 'pendaftar';

// GET /api/chat/messages — fetch recent messages (wajib login, tolak pendaftar)
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Silakan login terlebih dahulu', code: 'UNAUTHORIZED' },
        { status: 401 },
      );
    }

    if (session.user.role?.slug === PENDAFTAR_ROLE_SLUG) {
      return unauthorizedResponse(
        'Akun pendaftar menunggu verifikasi admin dan belum dapat mengakses chat internal.',
      );
    }

    const limit = Math.min(
      parseInt(request.nextUrl.searchParams.get('limit') || '60', 10),
      200,
    );

    const { data, error } = await getClient()
      .from('chat_messages')
      .select('*')
      .order('created_at', { ascending: true })
      .limit(limit);

    if (error) throw error;

    return NextResponse.json({ messages: data || [] });
  } catch (error: unknown) {
    console.error('GET /api/chat/messages error:', error);
    const message = error instanceof Error ? error.message : 'Terjadi kesalahan pada server';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// POST /api/chat/messages — send a message (wajib login, tolak pendaftar)
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user?.id) {
      return NextResponse.json(
        { error: 'Silakan login terlebih dahulu', code: 'UNAUTHORIZED' },
        { status: 401 },
      );
    }

    if (user.role?.slug === PENDAFTAR_ROLE_SLUG) {
      return unauthorizedResponse(
        'Akun pendaftar menunggu verifikasi admin dan tidak dapat mengirim pesan chat.',
      );
    }

    const { message } = await request.json();
    if (!message?.trim()) {
      return NextResponse.json(
        { error: 'Message cannot be empty' },
        { status: 400 },
      );
    }

    const { data, error } = await getClient()
      .from('chat_messages')
      .insert([
        {
          user_id: user.id,
          user_name: user.name || 'Anonymous',
          user_avatar: user.avatar || null,
          user_email: user.email || null,
          message: message.trim(),
        },
      ])
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ message: data }, { status: 201 });
  } catch (error: unknown) {
    console.error('POST /api/chat/messages error:', error);
    const message = error instanceof Error ? error.message : 'Terjadi kesalahan pada server';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
