import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { guardPermissions } from '@/lib/api-guard';
import { PERMISSIONS } from '@/lib/rbac';
import { supabaseAdmin } from '@/lib/supabase-storage';
import authOptions from '@/app/api/auth/[...nextauth]/auth-options';

function getClient() {
  if (!supabaseAdmin) throw new Error('Supabase admin client not configured.');
  return supabaseAdmin;
}

const SUPERUSER_SLUGS = ['admin', 'administrator', 'owner'];

// GET /api/notifications — list notifications filtered by current user's role
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Silakan login terlebih dahulu', code: 'UNAUTHORIZED' },
        { status: 401 },
      );
    }

    const userRoleSlug: string | undefined = session.user.role?.slug;
    const isSuperuser = userRoleSlug ? SUPERUSER_SLUGS.includes(userRoleSlug) : false;

    const { searchParams } = request.nextUrl;
    const unreadOnly = searchParams.get('unread') === 'true';
    const limit = Math.min(parseInt(searchParams.get('limit') || '50', 10), 100);
    const category = searchParams.get('category') || '';

    // Build base query
    let query = getClient()
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (unreadOnly) query = query.eq('is_read', false);
    if (category) query = query.eq('category', category);

    // Filter by role: superuser sees all; non-superuser sees only broadcast (null)
    // or notifications targeted to their role (fail-closed if role slug is absent).
    if (!isSuperuser) {
      if (userRoleSlug) {
        query = query.or(
          `target_role_slugs.is.null,target_role_slugs.cs.{${userRoleSlug}}`,
        );
      } else {
        query = query.is('target_role_slugs', null);
      }
    }

    const { data, error } = await query;
    if (error) throw error;

    // Unread count uses the same role filter (always exact count)
    let countQuery = getClient()
      .from('notifications')
      .select('*', { count: 'exact', head: true })
      .eq('is_read', false);

    if (category) countQuery = countQuery.eq('category', category);
    if (!isSuperuser) {
      if (userRoleSlug) {
        countQuery = countQuery.or(
          `target_role_slugs.is.null,target_role_slugs.cs.{${userRoleSlug}}`,
        );
      } else {
        countQuery = countQuery.is('target_role_slugs', null);
      }
    }

    const { count } = await countQuery;
    const unreadCount = count ?? 0;

    return NextResponse.json({
      notifications: data || [],
      unreadCount,
    });
  } catch (error: unknown) {
    console.error('GET /api/notifications error:', error);
    const message = error instanceof Error ? error.message : 'Terjadi kesalahan pada server';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// POST /api/notifications — create notification (hanya MANAGE_SYSTEM / Administrator)
export async function POST(request: NextRequest) {
  try {
    const guard = await guardPermissions(
      [PERMISSIONS.MANAGE_SYSTEM],
      'Anda tidak memiliki akses untuk membuat notifikasi sistem',
    );
    if (guard.error) return guard.error;

    const body = await request.json();
    const { title, message, type, category, event_type, link, metadata, target_role_slugs } = body;

    if (!title || !message) {
      return NextResponse.json(
        { error: 'title and message are required' },
        { status: 400 },
      );
    }

    const { data, error } = await getClient()
      .from('notifications')
      .insert({
        title,
        message,
        type: type || 'info',
        category: category || 'system',
        event_type: event_type || null,
        link: link || null,
        metadata: metadata || {},
        target_role_slugs: target_role_slugs ?? null,
        is_read: false,
      })
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ notification: data }, { status: 201 });
  } catch (error: unknown) {
    console.error('POST /api/notifications error:', error);
    const message = error instanceof Error ? error.message : 'Terjadi kesalahan pada server';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
